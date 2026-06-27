/**
 * CLT Floor Panel Properties Calculator
 * Organises UI interaction and delegates calculation to PanelProperties subclasses.
 */

// ── Helpers ─────────────────────────────────────────────────────────────────

function fmt(v, decimals = 2) {
    if (v === null || v === undefined || isNaN(v)) return '–';
    return Number(v).toLocaleString('en-AU', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    });
}

function fmtSci(v) {
    if (!v) return '–';
    // Express in engineering-friendly form (e.g. 3.89 × 10¹¹)
    const exp = Math.floor(Math.log10(Math.abs(v)));
    const coeff = v / 10 ** exp;
    return `${coeff.toFixed(3)} × 10<sup>${exp}</sup>`;
}

// ── Layer row builder ────────────────────────────────────────────────────────

function buildLayerRows(n, defaultThickness, defaultGrade, method) {
    const tbody = document.getElementById('layer-tbody');
    tbody.innerHTML = '';

    // For Shear Analogy: must be symmetric → auto-mirror orientation from top half
    // For Gamma: only 3 or 5 layers, always 0/90/0 or 0/90/0/90/0
    const orientations = autoOrientations(n);

    for (let i = 0; i < n; i++) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="text-center fw-semibold">Layer ${i + 1}</td>
          <td>
            <input type="number" class="form-control form-control-sm layer-thickness"
                   value="${defaultThickness}" min="1" max="500" step="1">
          </td>
          <td>
            <select class="form-select form-select-sm layer-orientation">
              <option value="0"  ${orientations[i] === 0  ? 'selected' : ''}>0° (Longitudinal)</option>
              <option value="90" ${orientations[i] === 90 ? 'selected' : ''}>90° (Transverse)</option>
            </select>
          </td>
          <td>
            <select class="form-select form-select-sm layer-grade">
              ${Object.keys(GRADES).map(k =>
                  `<option ${k === defaultGrade ? 'selected' : ''}>${k}</option>`
              ).join('')}
            </select>
          </td>`;
        tbody.appendChild(tr);
    }
}

function autoOrientations(n) {
    // Standard CLT: start 0°, alternate. Symmetric pattern guaranteed for odd n.
    return Array.from({ length: n }, (_, i) => i % 2 === 0 ? 0 : 90);
}

// ── Collect inputs → CLTLayupType ────────────────────────────────────────────

function buildLayup() {
    const beff  = parseFloat(document.getElementById('input-beff').value);
    const Lref  = parseFloat(document.getElementById('input-length').value); // mm
    const rows  = document.querySelectorAll('#layer-tbody tr');

    const layers = Array.from(rows).map((tr, i) => {
        const t     = parseFloat(tr.querySelector('.layer-thickness').value);
        const theta = parseInt(tr.querySelector('.layer-orientation').value, 10);
        const grade = GRADES[tr.querySelector('.layer-grade').value];
        return new CLTLayerType(i + 1, t, theta, grade);
    });

    return new CLTLayupType('CLT Panel', layers, beff, Lref);
}

// ── Validation ───────────────────────────────────────────────────────────────

function validate(layup, method) {
    const n = layup.layers.length;
    const errors = [];

    if (method === 'Shear Analogy') {
        if (n < 3 || n > 9) errors.push('Shear Analogy requires 3–9 layers.');
        if (!layup.isSymmetric()) errors.push('Shear Analogy requires a symmetric layup (mirror from top to bottom).');
    }

    if (method === 'Gamma') {
        if (n !== 3 && n !== 5) errors.push('Gamma method requires exactly 3 or 5 layers.');
        if (!layup.isSymmetric()) errors.push('Gamma method requires a symmetric layup.');
    }

    return errors;
}

// ── Render output ────────────────────────────────────────────────────────────

function renderSectionProperties(layerData) {
    const tbody = document.getElementById('section-tbody');
    tbody.innerHTML = layerData.map(lp => `
      <tr>
        <td class="text-center">${lp.layerIndex}</td>
        <td class="text-center">${fmt(lp.ti, 1)}</td>
        <td class="text-center">${fmt(lp.hi, 2)}</td>
        <td class="text-center">${lp.theta}°</td>
        <td class="text-center">${fmt(lp.EiXX, 0)}</td>
        <td class="text-center">${fmt(lp.hi, 2)}</td>
        <td class="text-center">${fmt(lp.Gi, 1)}</td>
      </tr>`).join('');
}

function renderShearAnalogy(result, beff) {
    const tbody = document.getElementById('sa-tbody');
    tbody.innerHTML = result.layerData.map(lp => `
      <tr>
        <td class="text-center">Layer ${lp.layerIndex}</td>
        <td class="text-end">${fmt(lp.beff_ti3_12, 0)}</td>
        <td class="text-end">${fmt(lp.beff_ti_h2, 0)}</td>
        <td class="text-center">${fmt(lp.EiXX, 0)}</td>
        <td class="text-end"><span class="text-monospace">${fmtSci(lp.EiIi)}</span></td>
      </tr>`).join('');

    document.getElementById('sa-sum').innerHTML  = fmtSci(result.SEiIi_XX);
    document.getElementById('sa-eieff').innerHTML = fmtSci(result.EI_eff);
}

function renderGamma(result) {
    document.getElementById('gm-na').textContent = fmt(result.neutralAxis, 2) + ' mm';
    const tbody = document.getElementById('gm-tbody');
    const d = '<td class="text-center text-muted">–</td>';
    tbody.innerHTML = result.layerData.map(lp => {
        const is90 = lp.EiXX === 0;
        return `
          <tr>
            <td class="text-center">Layer ${lp.layerIndex}</td>
            <td class="text-center">${fmt(lp.EiXX, 0)}</td>
            ${is90 ? d : `<td class="text-end">${fmt(lp.ai, 2)}</td>`}
            ${is90 ? d : `<td class="text-end">${fmt(lp.beff_ti3_12, 0)}</td>`}
            ${is90 ? d : `<td class="text-end">${fmt(lp.beff_ti_h2, 0)}</td>`}
            ${is90 ? d : `<td class="text-center">${fmt(lp.gamma, 4)}</td>`}
            ${is90 ? d : `<td class="text-end"><span class="text-monospace">${fmtSci(lp.EiIi)}</span></td>`}
          </tr>`;
    }).join('');

    document.getElementById('gm-sum').innerHTML  = fmtSci(result.SEiIi_gamma);
    document.getElementById('gm-eieff').innerHTML = fmtSci(result.EI_eff);
}

// ── Method visibility ────────────────────────────────────────────────────────

function syncMethodVisibility(method) {
    document.getElementById('section-sa').style.display   = method === 'Shear Analogy' ? '' : 'none';
    document.getElementById('section-gamma').style.display = method === 'Gamma'         ? '' : 'none';
}

// ── Main calculate ────────────────────────────────────────────────────────────

function calculate() {
    const method = document.querySelector('input[name="method"]:checked').value;
    const layup  = buildLayup();
    const errors = validate(layup, method);

    const alertBox = document.getElementById('alert-box');
    if (errors.length) {
        alertBox.textContent = errors.join(' ');
        alertBox.style.display = '';
        document.getElementById('output-section').style.display = 'none';
        return;
    }
    alertBox.style.display = 'none';

    let result;
    if (method === 'Shear Analogy') {
        result = new ShearAnalogyMethod().calculate(layup);
    } else {
        result = new GammaMethod().calculate(layup);
    }

    document.getElementById('output-section').style.display = '';
    syncMethodVisibility(method);

    renderSectionProperties(result.layerData);

    if (method === 'Shear Analogy') {
        renderShearAnalogy(result, layup.beff);
    } else {
        renderGamma(result);
    }
}

// ── Init ─────────────────────────────────────────────────────────────────────

function init() {
    const methodRadios   = document.querySelectorAll('input[name="method"]');
    const numLayersInput = document.getElementById('input-num-layers');
    const thicknessInput = document.getElementById('input-thickness');
    const gradeSelect    = document.getElementById('input-grade');

    function refreshLayers() {
        const n       = parseInt(numLayersInput.value, 10);
        const t       = parseFloat(thicknessInput.value);
        const grade   = gradeSelect.value;
        const method  = document.querySelector('input[name="method"]:checked').value;
        buildLayerRows(n, t, grade, method);
    }

    function updateLayerOptions(method) {
        const current = numLayersInput.value;
        if (method === 'Gamma') {
            numLayersInput.innerHTML = `
              <option value="3" ${current === '3' ? 'selected' : ''}>3 layers</option>
              <option value="5" ${current === '5' ? 'selected' : ''}>5 layers</option>`;
            if (current !== '3' && current !== '5') numLayersInput.value = '3';
        } else {
            numLayersInput.innerHTML = `
              <option value="3" ${current === '3' ? 'selected' : ''}>3 layers</option>
              <option value="5" ${current === '5' ? 'selected' : ''}>5 layers</option>
              <option value="7" ${current === '7' ? 'selected' : ''}>7 layers</option>
              <option value="9" ${current === '9' ? 'selected' : ''}>9 layers</option>`;
        }
    }

    methodRadios.forEach(r => r.addEventListener('change', () => {
        updateLayerOptions(r.value);
        refreshLayers();
    }));

    numLayersInput.addEventListener('change', refreshLayers);
    thicknessInput.addEventListener('change', refreshLayers);
    gradeSelect.addEventListener('change', refreshLayers);

    document.getElementById('btn-calculate').addEventListener('click', calculate);

    // Bootstrap
    const initialMethod = document.querySelector('input[name="method"]:checked').value;
    updateLayerOptions(initialMethod);
    refreshLayers();
}

document.addEventListener('DOMContentLoaded', init);
