import './style.css';
import { captureReferral } from './services/referral.js';
import { initAuthListener } from './services/auth.js';
import { render } from './app.js';

captureReferral();
initAuthListener();
render();
