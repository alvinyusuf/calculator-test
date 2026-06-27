/**
 * Base class for panel property calculations.
 * Usage: new ShearAnalogyMethod().calculate(layup) => PanelPropertiesType
 *        new GammaMethod().calculate(layup)         => PanelPropertiesType
 */
class PanelProperties {
    /**
     * @param {CLTLayupType} layup
     * @returns {PanelPropertiesType}
     */
    calculate(layup) {
        throw new Error('Implement in subclass');
    }

    /**
     * Returns centroid of each layer measured from the BOTTOM of the panel (mm).
     * layers[0] = top layer.
     * @param {CLTLayerType[]} layers
     */
    _centroids(layers) {
        const total = layers.reduce((s, l) => s + l.thickness, 0);
        let fromTop = 0;
        return layers.map(layer => {
            const centFromTop = fromTop + layer.thickness / 2;
            fromTop += layer.thickness;
            return total - centFromTop;   // convert to from-bottom
        });
    }

    /**
     * Neutral axis from bottom of panel (mm).
     * Only layers with EiXX > 0 contribute.
     * @param {CLTLayerType[]} layers
     * @param {number[]} centroids - centroid from bottom per layer
     * @param {number[]} [gammas]  - gamma factors (defaults to all 1)
     */
    _neutralAxis(layers, centroids, gammas) {
        let sumEAz = 0, sumEA = 0;
        layers.forEach((layer, i) => {
            const g = gammas ? gammas[i] : 1;
            const EA = g * layer.EiXX * layer.thickness;
            sumEAz += EA * centroids[i];
            sumEA  += EA;
        });
        return sumEA > 0 ? sumEAz / sumEA : 0;
    }
}

// ---------------------------------------------------------------------------
// Shear Analogy Method  (proHolz Vol.1, Section 4.1.3)
// Valid for 3–9 symmetric layers.
// ---------------------------------------------------------------------------
class ShearAnalogyMethod extends PanelProperties {
    calculate(layup) {
        const result  = new PanelPropertiesType('Shear Analogy');
        const layers  = layup.getLayers();
        const n       = layers.length;
        const beff    = layup.beff;

        const centroids = this._centroids(layers);
        // Reference point = bottom layer thickness below panel bottom face (per Excel)
        const t_ref = layers[n - 1].thickness;

        let SEiIi = 0;
        const layerData = layers.map((layer, i) => {
            const lp = new CLTLayerPropertiesType(
                i + 1,
                layer.thickness,
                centroids[i],
                layer.orientation,
                layer.EiXX,
                layer.Gi
            );
            // ai = absolute centroid position from reference (matches Excel yi / hi columns)
            lp.hi          = centroids[i] + t_ref;
            lp.beff_ti3_12 = beff * layer.thickness ** 3 / 12;
            lp.beff_ti_h2  = beff * layer.thickness * lp.hi ** 2;
            lp.EiIi        = layer.EiXX * (lp.beff_ti3_12 + lp.beff_ti_h2);
            SEiIi         += lp.EiIi;
            return lp;
        });

        result.layerData = layerData;
        result.SEiIi_XX  = SEiIi;
        result.EI_eff    = SEiIi;

        return result;
    }
}

// ---------------------------------------------------------------------------
// Gamma Method  (proHolz Vol.1, Section 4.2)
// Valid for 3 or 5 symmetric layers only.
// ---------------------------------------------------------------------------
class GammaMethod extends PanelProperties {
    calculate(layup) {
        const result  = new PanelPropertiesType('Gamma');
        const layers  = layup.getLayers();
        const n       = layers.length;
        const beff    = layup.beff;
        const Lref    = layup.Lref;

        const centroids = this._centroids(layers);
        const t_ref     = layers[n - 1].thickness;
        // yi = absolute centroid from reference point (same reference as Shear Analogy)
        const yi        = centroids.map(c => c + t_ref);

        // Indices of effective (0°) layers
        const effIdx = layers.reduce((acc, l, i) => l.orientation === 0 ? [...acc, i] : acc, []);
        const nEff   = effIdx.length;
        // Middle effective layer (d2 in Excel) always gets γ = 1
        const midEff = nEff === 3 ? effIdx[1] : -1;

        // γ = 1 / (1 + π²·Ei·ti / ((beff/t_conn)·G_R·Lref²))
        // AC = ti (tebal layer efektif), AD = beff/t_conn (tebal konektor berikutnya)
        const gammas = new Array(n).fill(1);
        effIdx.forEach((i, k) => {
            if (i === midEff) return;
            const connIdx  = k < (nEff - 1) / 2 ? i + 1 : i - 1;
            const t_i      = layers[i].thickness;
            const t_conn   = layers[connIdx].thickness;
            const b_over_d = beff / t_conn;
            const G_R      = layers[connIdx].grade.G_90;
            const E        = layers[i].grade.E;
            gammas[i] = 1 / (1 + (Math.PI ** 2 * E * t_i) / (b_over_d * G_R * Lref ** 2));
        });

        const zbar = this._neutralAxis(layers, centroids, gammas);
        result.neutralAxis = zbar;

        let SEiIi_gamma = 0;
        const layerData = layers.map((layer, i) => {
            const lp = new CLTLayerPropertiesType(
                i + 1, layer.thickness, centroids[i],
                layer.orientation, layer.EiXX, layer.Gi
            );
            lp.hi          = yi[i];
            lp.gamma       = gammas[i];
            lp.ai          = Math.abs(centroids[i] - zbar);
            lp.beff_ti3_12 = beff * layer.thickness ** 3 / 12;
            lp.beff_ti_h2  = gammas[i] * beff * layer.thickness * lp.ai ** 2;
            lp.EiIi        = layer.EiXX * (lp.beff_ti3_12 + lp.beff_ti_h2);
            SEiIi_gamma   += lp.EiIi;
            return lp;
        });

        result.layerData   = layerData;
        result.SEiIi_gamma = SEiIi_gamma;
        result.EI_eff      = SEiIi_gamma;

        return result;
    }
}
