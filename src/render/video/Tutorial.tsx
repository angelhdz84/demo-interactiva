import React from "react";
import { AbsoluteFill, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { StepsDocument } from "../../schema/steps.schema.js";

type Props = { doc: StepsDocument; secondsPerShot: number };

export const Tutorial: React.FC<Props> = ({ doc, secondsPerShot }) => {
  const { fps, width, height } = useVideoConfig();
  const framesPerShot = Math.max(1, Math.round(secondsPerShot * fps));

  return (
    <AbsoluteFill style={{ backgroundColor: "#0f172a", color: "#f8fafc", fontFamily: "Arial, sans-serif" }}>
      {doc.shots.map((shot, i) => {
        const from = i * framesPerShot;
        return (
          <Sequence key={shot.n} from={from} durationInFrames={framesPerShot}>
            <ShotView shot={shot} width={width} height={height} framesPerShot={framesPerShot} project={doc.project} role={doc.role} goal={doc.goal} />
          </Sequence>
        );
      })}
      <AbsoluteFill style={{ justifyContent: "flex-start", padding: 28 }}>
        <div style={{ fontSize: 22, opacity: 0.9 }}>{doc.project} · {doc.role}</div>
        <div style={{ fontSize: 38, fontWeight: 700, marginTop: 8 }}>{doc.goal}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const ShotView: React.FC<{ shot: StepsDocument["shots"][number]; width: number; height: number; framesPerShot: number; project: string; role: string; goal: string }> = ({ shot, width, height, framesPerShot }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 200 } });
  const opacity = interpolate(frame, [0, 12, framesPerShot - 12, framesPerShot], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const rect = shot.rect;
  const scale = rect ? interpolate(frame, [0, framesPerShot], [1, 1.15], { extrapolateRight: "clamp" }) : 1;
  const tx = rect ? interpolate(frame, [0, framesPerShot], [0, (width / 2 - (rect.x + rect.w / 2)) * 0.15], { extrapolateRight: "clamp" }) : 0;
  const ty = rect ? interpolate(frame, [0, framesPerShot], [0, (height / 2 - (rect.y + rect.h / 2)) * 0.15], { extrapolateRight: "clamp" }) : 0;

  // staticFile espera assets en public/; en build real copia shots a public/shots o usa ruta absoluta via server.
  const imgSrc = shot.file.startsWith("http") ? shot.file : staticFile(shot.file.replace(/^shots\//, "shots/"));

  return (
    <AbsoluteFill style={{ opacity }}>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: 48, paddingTop: 150, paddingBottom: 140 }}>
        <div style={{ width: width - 96, height: height - 290, overflow: "hidden", borderRadius: 18, boxShadow: "0 20px 60px rgba(0,0,0,.45)", border: "1px solid rgba(255,255,255,.12)", transform: `scale(${enter})` }}>
          <Img src={imgSrc} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `translate(${tx}px, ${ty}px) scale(${scale})`, transformOrigin: "center center" }} />
          {rect ? <div style={{ position: "absolute", left: rect.x, top: rect.y + 150, width: rect.w, height: rect.h, border: "4px solid #f59e0b", borderRadius: 10, boxShadow: "0 0 0 9999px rgba(15,23,42,.15)" }} /> : null}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "flex-end", padding: 36 }}>
        <div style={{ background: "rgba(15,23,42,.88)", border: "1px solid rgba(255,255,255,.12)", padding: "20px 24px", borderRadius: 14, maxWidth: 1200 }}>
          <div style={{ fontSize: 18, color: "#f59e0b", marginBottom: 6 }}>Paso {shot.n}</div>
          <div style={{ fontSize: 34, fontWeight: 700, marginBottom: 8 }}>{shot.caption}</div>
          <div style={{ fontSize: 24, color: "#e2e8f0" }}>{shot.say}</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
