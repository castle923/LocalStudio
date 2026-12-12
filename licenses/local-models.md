# 로컬 AI 모델과 사용 조건

이 PC에서 로그인·API 키·종량제 결제 없이 추론한다. 모델과 음성 데이터마다 조건이 다르다. 아래 링크는 원 출처이며 모델 파일은 프로젝트 ZIP에 들어가지 않는다.

| 기능 | 원 출처 | 사용할 때 확인할 점 |
|---|---|---|
| 한국어 문구·대본·HTML | [Qwen3 4B Instruct](https://ollama.com/library/qwen3:4b-instruct) | 기존 Ollama의 모델 파일을 읽고 작업 전용 서버에서 실행한다. |
| 이미지 설명 | [Gemma 3 4B](https://ai.google.dev/gemma/terms) | Gemma 이용 조건을 따른다. 시각 설명은 정확하지 않을 수 있다. |
| 한국어 전사 | [faster-whisper-small](https://huggingface.co/Systran/faster-whisper-small) | 모델 카드에 MIT가 표시되어 있다. 결과와 타임코드를 직접 수정할 수 있다. |
| 한국어 내레이션 | [Piper KSS 모델 카드](https://huggingface.co/rhasspy/piper-voices/blob/main/ko/ko_KR/kss/medium/MODEL_CARD) | 음성 학습 데이터에 CC BY-NC-SA 4.0이 표시되어 있다. 상업용 프로젝트에는 권리를 확인한 본인 녹음 등을 가져올 수 있다. |
| 이미지·참조 이미지 변형 | [Segmind SSD-1B](https://huggingface.co/segmind/SSD-1B) | 모델 카드의 Apache-2.0과 입력 이미지에 대한 권리를 확인한다. |
| 영상 | [AnimateDiff v1.5.2 모션 어댑터](https://huggingface.co/guoyww/animatediff-motion-adapter-v1-5-2), [Stable Diffusion v1.5](https://huggingface.co/stable-diffusion-v1-5/stable-diffusion-v1-5) | 두 모델을 조합한다. 기반 모델 카드에 CreativeML Open RAIL-M이 표시되어 있다. |
| 음악 | [MusicGen small](https://huggingface.co/facebook/musicgen-small) | 가중치는 CC BY-NC 4.0 비상업용이다. 상업 작업에는 사용 권한이 있는 음악 파일을 넣는다. |

오프라인 생성에 설치된 모델 위치는 `%LOCALAPPDATA%\LocalStudio\ai\models`다. 기존 Qwen·Gemma 파일과 Ollama 설치는 변경하지 않는다.
