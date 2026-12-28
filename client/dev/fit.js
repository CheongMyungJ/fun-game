// 사진 맞추기의 자료(얼굴 자리 478점 ↔ 머리 정점)를 굽고 시험하는 쪽. window.K 로 스크립트가 부른다
import { loadWear, loadWearTex } from '../src/models/wear.js';
import * as THREE from 'three';
import * as head from '../src/models/realhead.js'; import * as face from '../src/models/realface.js'; import * as body from '../src/models/realbody.js'; import * as skin from '../src/models/realskin.js'; import * as custom from '../src/models/realcustom.js';
import * as F from '@shared/face.js'; import { createCharacter } from '../src/models/character.js'; import { Studio, makeRenderer } from '../src/ui/studio.js'; import { openFinder } from '../src/fit/find.js'; import * as solve from '../src/fit/solve.js'; import * as fit from '../src/fit/index.js'; import * as tint from '../src/fit/tint.js';
await Promise.all([head.loadHead(), loadWear(), loadWearTex()]); window.K = { THREE, head, face, body, skin, custom, F, createCharacter, Studio, makeRenderer, openFinder, solve, fit, tint }; window.__ready = 1;
