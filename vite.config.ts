import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

export default defineConfig({
  // GitHub Pages 는 저장소 이름 아래 경로로 서빙한다.
  base: '/geulssi/',
  plugins: [preact()],
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
    // vitest 는 CSS 를 빈 내용으로 읽는다 → 토큰 대비 테스트가 테마 파일을 읽도록 그 파일만 처리한다.
    css: { include: [/theme\.css/] },
  },
});
