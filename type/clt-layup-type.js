class CLTLayupType {
    /**
     * @param {string} name
     * @param {CLTLayerType[]} layers  - Ordered top to bottom
     * @param {number} beff            - Effective width in mm
     * @param {number} Lref            - Reference length in mm (used by Gamma method)
     */
    constructor(name, layers, beff, Lref) {
        this.name   = name;
        this.layers = layers;
        this.beff   = beff;
        this.Lref   = Lref;
    }

    getLayers() { return this.layers; }

    getTotalThickness() {
        return this.layers.reduce((s, l) => s + l.thickness, 0);
    }

    /** Symmetric means the layup reads the same from top and bottom */
    isSymmetric() {
        const n = this.layers.length;
        for (let i = 0; i < Math.floor(n / 2); i++) {
            const top = this.layers[i];
            const bot = this.layers[n - 1 - i];
            if (
                top.thickness   !== bot.thickness   ||
                top.orientation !== bot.orientation ||
                top.grade.name  !== bot.grade.name
            ) return false;
        }
        return true;
    }
}
