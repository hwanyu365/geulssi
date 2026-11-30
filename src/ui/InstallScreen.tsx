import { InstallGuide } from './InstallGuide';

export function InstallScreen() {
  return (
    <section class="install-page">
      <span class="eyebrow">OTF · Windows · macOS · 안드로이드 · iPhone·iPad</span>
      <h1 class="display">설치 방법</h1>
      <InstallGuide />
    </section>
  );
}
