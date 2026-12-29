// 사진 맞추기를 시험하는 쪽. window.K 로 스크립트가 부른다
import * as THREE from 'three';
import { loadWear, loadWearTex } from '../src/models/wear.js';
import * as head from '../src/fit/human.js';
import { loadToon } from '../src/models/toondata.js';
import * as F from '@shared/face.js'; import { createCharacter } from '../src/models/character.js'; import { Studio, makeRenderer } from '../src/ui/studio.js'; import { openFinder } from '../src/fit/find.js'; import * as solve from '../src/fit/solve.js'; import * as fit from '../src/fit/index.js'; import * as tint from '../src/fit/tint.js'; import * as ruler from '../src/fit/ruler.js'; import * as hair from '../src/fit/hair.js';
await Promise.all([head.loadHead(), loadToon(), loadWear(), loadWearTex()]); window.K = { THREE, head, F, createCharacter, Studio, makeRenderer, openFinder, solve, fit, tint, ruler, hair }; window.__ready = 1;
