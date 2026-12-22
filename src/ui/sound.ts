let ctx: AudioContext | undefined;

/** Notas curtas sintetizadas: nenhum arquivo de áudio para empacotar. */
export function play(kind: 'right' | 'wrong' | 'done') {
  try {
    ctx ??= new AudioContext();
    const notes = { right: [660, 880], wrong: [260, 200], done: [523, 659, 784, 1047] }[kind];
    notes.forEach((f, i) => {
      const at = ctx!.currentTime + i * 0.09;
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.12, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(at);
      osc.stop(at + 0.2);
    });
  } catch {
    // Máquina sem saída de áudio: o som é só um complemento.
  }
}
