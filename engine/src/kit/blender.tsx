import React from 'react';
import {AbsoluteFill, OffthreadVideo, Sequence, staticFile} from 'remotion';
import {b2f, useTimeline} from './time';

/**
 * Blender 샷 클립(public/projects/<id>/blender/<shot>.webm)을 장면 안에 깐다.
 * 클립은 `node scripts/blender.mjs <id> <shot>`이 만든다. 길이는 장면 길이 + 다음 전환.
 * - at: 장면 안에서 클립이 시작하는 비트(기본 0). 이 경우 샷은 --beats로 그 길이만큼 뽑는다
 * - 투명 배경으로 뽑은 샷은 알파가 그대로 살아 아래 층(색면·T 글자)과 합성된다
 * - 읽혀야 하는 카피는 Blender가 아니라 이 위에 T로 올린다(검수기가 글자를 잴 수 있게)
 */
export const BlenderShot: React.FC<{shot: string; at?: number; style?: React.CSSProperties}> = ({shot, at = 0, style}) => {
  const {t} = useTimeline();
  const video = (
    <AbsoluteFill style={style}>
      <OffthreadVideo src={staticFile(`projects/${t.id}/blender/${shot}.webm`)} transparent muted style={{width: '100%', height: '100%'}} />
    </AbsoluteFill>
  );
  return at > 0 ? <Sequence from={b2f(at, t)} layout="none">{video}</Sequence> : video;
};
