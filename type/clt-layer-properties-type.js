/** Computed per-layer properties used in calculation tables */
class CLTLayerPropertiesType {
    constructor(layerIndex, ti, zi, theta, EiXX, Gi) {
        this.layerIndex = layerIndex;  // 1-based from top
        this.ti         = ti;          // mm, thickness
        this.zi         = zi;          // mm, centroid from bottom of panel
        this.theta      = theta;       // °, orientation (0 or 90)
        this.EiXX       = EiXX;        // MPa
        this.Gi         = Gi;          // MPa
        // Filled in by calculation:
        this.hi         = 0;           // mm, distance from neutral axis
        this.gamma      = 1;           // Gamma factor (Gamma method only)
        this.ai         = 0;           // mm, effective arm (Gamma method)
        this.beff_ti3_12 = 0;          // mm⁴/m, local bending term
        this.beff_ti_h2  = 0;          // mm⁴/m, Steiner term
        this.EiIi        = 0;          // N·mm²/m
    }
}
