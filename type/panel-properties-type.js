class PanelPropertiesType {
    /**
     * @param {string} method  - 'Shear Analogy' | 'Gamma'
     */
    constructor(method) {
        this.method     = method;
        this.layerData  = [];   // CLTLayerPropertiesType[]
        this.SEiIi_XX   = 0;   // N·mm²/m, sum of EiIi (Shear Analogy)
        this.SEiIi_gamma = 0;  // N·mm²/m, sum of EiIi_eff (Gamma)
        this.EI_eff     = 0;   // N·mm²/m, effective bending stiffness
        this.neutralAxis = 0;  // mm, neutral axis from bottom of panel
    }
}
