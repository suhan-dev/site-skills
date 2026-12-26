// The words of the two rows about the intro (intro-markup.html), in the design system's tables. Import it once, before
// applyI18n() runs. The intro itself has no words here: it is English in both languages.
import { D } from "./i18n.js";

Object.assign(D.en, { "intro.skip": "Skip the intro", "intro.skipSub": "It plays once on this device", "intro.replay": "Replay the intro" });
Object.assign(D.ko, { "intro.skip": "인트로 건너뛰기", "intro.skipSub": "이 기기에서 한 번만 나옵니다", "intro.replay": "인트로 다시 보기" });
