export const limit = 60;
export const initial = Object.freeze({ rpm: 1200, temperature: 85 });

export function sample(random = Math.random) {
  return { rpm: 1000 + Math.floor(random() * 8001), temperature: 80 + Math.floor(random() * 31) };
}

export function record(samples, entry) {
  return [...samples.slice(1 - limit), entry];
}

export function statistics(samples, metric) {
  if (!samples.length) return null;
  const values = samples.map(item => item[metric]);
  return {
    minimum: Math.min(...values),
    maximum: Math.max(...values),
    average: Math.round(values.reduce((a, b) => a + b, 0) / values.length),
  };
}

export function points(samples, metric, range) {
  if (!samples.length) return '';
  const span = range[1] - range[0];
  return samples.map((entry, index) => {
    const x = 12 + 276 * (samples.length === 1 ? .5 : index / (samples.length - 1));
    const y = 110 - 98 * ((entry[metric] - range[0]) / span);
    return x.toFixed(2) + ',' + y.toFixed(2);
  }).join(' ');
}

export function csv(samples) {
  return [
    'leitura;rpm_simulado;temperatura_simulada_c',
    ...samples.map((entry, index) => (index + 1) + ';' + entry.rpm + ';' + entry.temperature),
  ].join('\r\n');
}
