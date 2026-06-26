class MaterialGradeType {
    constructor(name, E, E_90, G, G_90) {
        this.name = name;
        this.E    = E;     // MPa, modulus parallel to grain
        this.E_90 = E_90;  // MPa, modulus perpendicular to grain
        this.G    = G;     // MPa, shear modulus parallel
        this.G_90 = G_90;  // MPa, rolling shear modulus
    }
}

const GRADES = {
    MGP10: new MaterialGradeType('MGP10', 1100, 110, 687.5, 62.5),
    MGP12: new MaterialGradeType('MGP12', 1100, 110, 687.5, 62.5),
};
