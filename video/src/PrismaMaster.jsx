import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import filmData from './data/prisma_film_data.json';
import { MASTER_SCENES } from './timeline.js';
import { Scene0Hook } from './scenes/Scene0Hook.jsx';
import { Scene1Specs } from './scenes/Scene1Specs.jsx';
import { Scene2Embed } from './scenes/Scene2Embed.jsx';
import { Scene3Duel } from './scenes/Scene3Duel.jsx';
import { Scene4XRay } from './scenes/Scene4XRay.jsx';
import { Scene5Control } from './scenes/Scene5Control.jsx';
import { Scene6Backprop } from './scenes/Scene6Backprop.jsx';
import { Scene7Outro } from './scenes/Scene7Outro.jsx';

export function PrismaMaster() {
  const { meta, pca, presets, tempSweep, bestSurgery, backpropSteps } = filmData;
  const praise = presets.find((p) => p.id === 'elogio') || presets[0];
  const negation = presets.find((p) => p.id === 'negacao') || presets[1];

  const [s0, s1, s2, s3, s4, s5, s6, s7] = MASTER_SCENES;

  return (
    <AbsoluteFill style={{ backgroundColor: '#060608' }}>
      <Audio src={staticFile('audio/master_audio.wav')} />

      <Sequence from={s0.from} durationInFrames={s0.durationInFrames} name="0. Hook">
        <Scene0Hook meta={meta} />
      </Sequence>

      <Sequence from={s1.from} durationInFrames={s1.durationInFrames} name="1. Specs Nuas">
        <Scene1Specs meta={meta} />
      </Sequence>

      <Sequence from={s2.from} durationInFrames={s2.durationInFrames} name="2. Texto -> Vetor">
        <Scene2Embed preset={negation} pca={pca} meta={meta} />
      </Sequence>

      <Sequence from={s3.from} durationInFrames={s3.durationInFrames} name="3. Duelo da Negação">
        <Scene3Duel praise={praise} negation={negation} />
      </Sequence>

      <Sequence from={s4.from} durationInFrames={s4.durationInFrames} name="4. Raio-X & Cirurgia">
        <Scene4XRay negation={negation} bestSurgery={bestSurgery} meta={meta} />
      </Sequence>

      <Sequence from={s5.from} durationInFrames={s5.durationInFrames} name="5. Controle & Incerteza">
        <Scene5Control tempSweep={tempSweep} presets={presets} meta={meta} />
      </Sequence>

      <Sequence from={s6.from} durationInFrames={s6.durationInFrames} name="6. Backprop Ao Vivo">
        <Scene6Backprop backpropSteps={backpropSteps} />
      </Sequence>

      <Sequence from={s7.from} durationInFrames={s7.durationInFrames} name="7. Selo Científico">
        <Scene7Outro meta={meta} />
      </Sequence>
    </AbsoluteFill>
  );
}
