import { playDesk } from './desk.js';
import { playLamp } from './lamp.js';
import { playPuppet } from './puppetStage.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function playPlate(name, img) {
    if (name === 'home') return playDesk(img);
    if (name === 'ask') return playLamp(img);
    if (name === 'puppet') return playPuppet(img);
}

export function celebrate(stage, action) {
    if (reduced.matches || document.body.classList.contains('still')) return;
    const bits = document.createElement('div');
    bits.className = 'glints';
    bits.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 9; i++) {
        const bit = document.createElement('b');
        const angle = ((i + 0.5) * Math.PI * 2) / 9;
        bit.textContent = i % 3 ? '✦' : '✧';
        bit.style.left = 50 + Math.sin(angle) * 28 + '%';
        bit.style.top = 50 + Math.cos(angle) * 24 + '%';
        bit.style.setProperty('--dx', Math.sin(angle) * 28 + 'px');
        bit.style.setProperty('--dy', Math.cos(angle) * 22 - 10 + 'px');
        bit.style.animationDelay = (action === 'dress' ? 180 : 80) + i * 20 + 'ms';
        bits.append(bit);
    }
    stage.append(bits);
    setTimeout(() => bits.remove(), 1100);
}
