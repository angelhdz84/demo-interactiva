import React from "react";
import { Composition } from "remotion";
import { Tutorial } from "./Tutorial.js";
import type { StepsDocument } from "../../schema/steps.schema.js";

const demoDoc: StepsDocument = {
  version: 1,
  project: "demo",
  task: "demo",
  role: "Usuario",
  goal: "Demo de tutorial",
  locale: "es",
  shots: [
    { n: 1, file: "shots/01-goto.png", rect: null, action: "goto", say: "Abre la pantalla.", caption: "Pantalla inicial" }
  ]
};

export const RemotionRoot: React.FC = () => {
  const secondsPerShot = 4;
  return (
    <>
      <Composition
        id="Tutorial"
        component={Tutorial}
        durationInFrames={Math.max(1, demoDoc.shots.length * secondsPerShot * 30)}
        fps={30}
        width={1280}
        height={720}
        defaultProps={{ doc: demoDoc, secondsPerShot }}
      />
    </>
  );
};
