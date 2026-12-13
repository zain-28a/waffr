/* Placeholder scene: next */
import { kicker, lines } from '../lib/util.js';

export default {
    id: 'next',
    steps: 1,
    render: (c) => `
        <div class="copy">
            ${kicker({ ar: c.scenes.find((s) => s.id === 'next').title, en: c.scenes.find((s) => s.id === 'next').en })}
            <h2 class="h1" data-in="lines">${lines(c.scenes.find((s) => s.id === 'next').title)}</h2>
        </div>`,
    pose: () => ({}),
};
