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
    /**
     * Compute gamma factor for an effective (0°) layer.
     * Formula (proHolz Vol.1 Section 4.2):
     *   γ = 1 / (1 + π²·E·t² / (12·G_R·L²))
     *
     * @param {CLTLayerType} effLayer   - the 0° bending layer
     * @param {CLTLayerType} connLayer  - adjacent 90° connector layer
     * @param {number}       Lref       - reference length mm
     */
    _gamma(effLayer, connLayer, Lref) {
        const E   = effLayer.grade.E;
        const G_R = connLayer.grade.G_90;
        const t   = effLayer.thickness;
        return 1 / (1 + (Math.PI ** 2 * E * t ** 2) / (12 * G_R * Lref ** 2));
    }

    calculate(layup) {
        const result  = new PanelPropertiesType('Gamma');
        const layers  = layup.getLayers();
        const n       = layers.length;
        const beff    = layup.beff;
        const Lref    = layup.Lref;

        const centroids = this._centroids(layers);

        // Assign gamma factors -------------------------------------------
        // layers[0] = top, layers[n-1] = bottom
        // For 3-layer (0°,90°,0°): outer layers 0 and 2 get γ<1, connector is layer 1
        // For 5-layer (0°,90°,0°,90°,0°): outer layers 0 and 4 get γ, middle (2) gets γ=1
        const gammas = new Array(n).fill(1);

        if (n === 3) {
            // top outer: adjacent connector is layers[1]
            gammas[0] = this._gamma(layers[0], layers[1], Lref);
            gammas[2] = gammas[0];   // symmetric
        } else if (n === 5) {
            // outer layers adjacent to 90° connector
            gammas[0] = this._gamma(layers[0], layers[1], Lref);
            gammas[4] = gammas[0];   // symmetric
            // middle 0° layer (index 2) stays γ=1
        }

        const zbar = this._neutralAxis(layers, centroids, gammas);
        result.neutralAxis = zbar;

        let SEiIi_gamma = 0;
        const layerData = layers.map((layer, i) => {
            const lp = new CLTLayerPropertiesType(
                i + 1,
                layer.thickness,
                centroids[i],
                layer.orientation,
                layer.EiXX,
                layer.Gi
            );
            lp.gamma       = gammas[i];
            lp.ai          = Math.abs(centroids[i] - zbar); // absolute distance from NA
            lp.beff_ti3_12 = beff * layer.thickness ** 3 / 12;
            lp.beff_ti_h2  = gammas[i] * beff * layer.thickness * lp.ai ** 2;
            lp.EiIi        = layer.EiXX * (lp.beff_ti3_12 + lp.beff_ti_h2);
            SEiIi_gamma   += lp.EiIi;
            return lp;
        });

        result.layerData    = layerData;
        result.SEiIi_gamma  = SEiIi_gamma;
        result.EI_eff       = SEiIi_gamma;

        return result;
    }
}
