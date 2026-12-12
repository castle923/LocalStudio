# 생성형 장면 번들

- 로컬 구현 원본은 scene.js, 번들 결과는 ../../core/showcase/generative.js다.
- Three.js 0.185.1은 MIT 라이선스다. 저작권 및 전문은 THREE-LICENSE.txt에 있다.
- GSAP 3.14.2의 원본 고지. Copyright 2008–2025 GreenSock. All rights reserved. https://gsap.com/standard-license 의 조건이 적용된다. 설치된 패키지는 이 라이선스를 “Standard 'no charge'”로 표시한다. 이 고지는 GSAP을 MIT로 재분류하지 않는다.
- esbuild 0.28.0은 MIT 라이선스이며 빌드에만 사용한다.

Windows에서 기존 로컬 패키지로 재생성하려면 다음 두 명령을 실행한다. 지정된 세 버전이 다르면 중단하며 설치나 다운로드를 실행하지 않는다.

    & "$env:USERPROFILE\.codex\tooling\design-studio\node-v26.11.1-win-x64\node.exe" LocalStudio\tools\generative-scene\build.cjs
    & "$env:USERPROFILE\.codex\tooling\design-studio\node-v26.11.1-win-x64\node.exe" LocalStudio\tests\generative-scene.cjs

Canvas는 Three.js의 PerspectiveCamera, Vector3, Euler, Quaternion을 이용해 좌표를 투영한다. 동일 객체를 재사용하며 WebGL 컨텍스트는 만들지 않는다. GSAP은 장면 시계와 전환의 두 애니메이션을 한 번만 생성한다. 기존 requestAnimationFrame 루프에서 고정 버전의 render 메서드를 직접 호출하고 자체 ticker는 종료한다. 이 내부 API는 GSAP을 업데이트할 때 재검증해야 한다.
