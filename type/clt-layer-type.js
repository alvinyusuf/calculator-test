class CLTLayerType {
    /**
     * @param {number} index       - Layer number, 1-based from top
     * @param {number} thickness   - Layer thickness in mm
     * @param {number} orientation - 0 (longitudinal) or 90 (transverse)
     * @param {MaterialGradeType} grade
     */
    constructor(index, thickness, orientation, grade) {
        this.index       = index;
        this.thickness   = thickness;
        this.orientation = orientation;
        this.grade       = grade;
    }

    /** Modulus in XX direction: 0° layers carry bending, 90° layers don't */
    get EiXX() {
        return this.orientation === 0 ? this.grade.E : 0;
    }

    /** Shear modulus for the layer */
    get Gi() {
        return this.orientation === 0 ? this.grade.G : this.grade.G_90;
    }
}
