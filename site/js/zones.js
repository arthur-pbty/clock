// Liste de fuseaux horaires filtrable (réglages et horloges du monde).

function normalize(text) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/_/g, ' ');
}

let allZones = null;
function zones() {
  if (!allZones) {
    try { allZones = Intl.supportedValuesOf('timeZone'); } catch { allZones = ['UTC', 'Europe/Paris', 'Europe/London', 'America/New_York', 'Asia/Tokyo']; }
    if (!allZones.includes('UTC')) allZones.unshift('UTC');
  }
  return allZones;
}

/** Liste de fuseaux filtrable. */
export function zonePicker(input, list, onPick) {
  const draw = () => {
    const q = normalize(input.value.trim());
    const matches = zones().filter((z) => !q || normalize(z).includes(q)).slice(0, 60);
    list.replaceChildren(...matches.map((z) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'option');
      const name = document.createElement('span');
      name.textContent = z.split('/').pop().replace(/_/g, ' ');
      const small = document.createElement('small');
      small.textContent = z;
      b.append(name, small);
      b.addEventListener('click', () => onPick(z));
      return b;
    }));
  };
  input.addEventListener('input', draw);
  draw();
  return draw;
}

