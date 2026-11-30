import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './ui/theme.css';
import { render } from 'preact';
import { App } from './app';
import { applyTheme, browserStorage, readTheme } from './ui/skin';

applyTheme(document.documentElement, readTheme(browserStorage()));

render(<App />, document.getElementById('app')!);
