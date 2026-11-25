# 합성, 색, 소리와 납품

## 합성과 색

- 경계가 딱 잘려야 할 때는 기하 클립, 반투명 경계가 필요할 때는 알파 마스크, 소스 밝기를 마스크로 써야 할 때는 루마 매트를 고려한다. 이미지와 매트가 함께 움직여야 할 때는 같은 로컬 변환을 사용한다. 똑같은 매트가 여러 번 렌더되면 ID 충돌 여부를 점검한다.
- 마스크 문제는 가장 밝은 곳과 가장 어두운 곳의 경계, 빠른 스윕이 통과하는 프레임, 이전·다음 컷의 첫 프레임에서 검사한다. 반투명 가장자리에 검은 테두리가 보이면 합성 순서와 알파 해석을 확인한다. 블러나 그레인으로 가리지 않는다.
- 색은 **작업 공간**, **표시 변환**, **출력 태그와 인코딩**을 따로 본다. 입력부터 태그가 잘못된 파일은 출력 태그만 바꿔도 색이 고쳐진다는 보장이 없다. 변환 전후 같은 색상 패치와 얼굴·브랜드색을 비교한다. HDR·SDR은 납품처가 요청한 표현 범위를 확인한다.
- 질감은 화면의 소재를 읽게 하는 범위에서 쓴다. 작은 화면에서 가는 선과 텍스처가 떨리면 대비를 낮추거나 굵기와 간격을 조정해 다시 렌더한다. 모션 블러는 움직이는 피사체의 방향성과 레이어 경계를 확인한 뒤 구간을 제한한다.

근거 [Adobe 트랙 매트](https://helpx.adobe.com/after-effects/using/track-mattes-and-traveling-mattes.html) · [OpenColorIO 색 관리 설정](https://opencolorio.readthedocs.io/en/latest/guides/authoring/overview.html) · [Remotion 모션 블러](https://www.remotion.dev/docs/motion-blur/camera-motion-blur)

## 사운드 편집과 믹스

- 큐를 **사건을 알리는 소리**, **재질·공간의 단서**, **음악의 흐름**, **목소리**로 나눈다. 같은 타격을 두 트랙이 과하게 강조하면 한 트랙을 빼고 비교한다. 중요한 정보와 사운드 장식이 경쟁하면 정보 전달이 먼저다.
- 컷을 오버랩할 때 음악·효과음의 볼륨 변화와 총 음량을 확인한다. 겹치는 소스가 유사할 때 단순 페이드가 순간적으로 더 커지거나 얇아질 수 있다. 오버랩 길이, 각 트랙의 곡선, 필요 시 모노 합산을 확인한다.
- 납품처 요구가 있으면 해당 라우드니스·트루 피크 기준을 따르고, 없으면 장르·재생 환경에서 음악과 음성 균형을 먼저 판단한다. 프로젝트의 WAV RMS와 MP4 LUFS, 샘플 피크, true peak를 구분해서 기록한다. 자동 타격 검출은 관찰 보조이고 실제 청취를 대신하지 않는다.

근거 [Remotion 오디오 전환](https://www.remotion.dev/docs/transitions/audio-transitions) · [EBU 믹싱과 라우드니스 실무](https://tech.ebu.ch/publications/tech3343)

## 접근성, 프레임 및 납품 검사

- 음성이나 중요한 환경음이 뜻을 전달하면 자막에 그 정보를 포함할지 확인한다. 화면 위 고정 타이포와 별도 캡션 파일의 역할을 구분한다. 모바일 크기와 음소거에서 핵심 정보가 가려지거나 지나가지 않는지 본다.
- 빠른 밝기 반전, 포화 적색 점멸, 큰 화면 플래시는 따로 검사한다. 화면이 넓게 반복해서 번쩍이는 연출이 메시지의 필수 요소인지 보고, 다른 강조 방식으로 대체하거나 납품 기준의 임계값을 실제 프레임으로 검증한다. 확인 없이 접근성 준수를 선언하지 않는다.
- 완성 MP4에 대해 재생 시간·영상/오디오 스트림·해상도·프레임레이트·픽셀 포맷·색 태그를 확인한다. 예를 들어 `ffprobe -v error -show_streams -show_format -of json video.mp4`로 메타데이터를 읽고, 첫 컷·컷 경계·마지막 컷은 출력 파일에서 직접 확인한다.
- 목표 플랫폼이 제공되면 코덱·비율·오디오·색 규격을 해당 공식 문서에서 확인한다. 예를 들어 YouTube의 SDR 권장 BT.709는 모든 납품 플랫폼과 HDR에도 자동으로 적용되는 규칙이 아니다.

근거 [W3C 사전 녹화 자막](https://www.w3.org/WAI/WCAG22/Understanding/captions-prerecorded.html) · [W3C 플래시 기준](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) · [FFprobe 문서](https://ffmpeg.org/ffprobe.html) · [YouTube 업로드 권장 설정](https://support.google.com/youtube/answer/1722171)
