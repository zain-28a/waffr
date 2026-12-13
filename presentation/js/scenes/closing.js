/* Placeholder scene: closing */
import { kicker, lines } from '../lib/util.js';

export default {
    id: 'closing',
    steps: 1,
    render: (c) => `
        <div class="copy">
            ${kicker({ ar: c.scenes.find((s) => s.id === 'closing').title, en: c.scenes.find((s) => s.id === 'closing').en })}
            <h2 class="h1" data-in="lines">${lines(c.scenes.find((s) => s.id === 'closing').title)}</h2>
        </div>`,
    pose: () => ({}),
};
