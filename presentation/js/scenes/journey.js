/* Placeholder scene: journey */
import { kicker, lines } from '../lib/util.js';

export default {
    id: 'journey',
    steps: 1,
    render: (c) => `
        <div class="copy">
            ${kicker({ ar: c.scenes.find((s) => s.id === 'journey').title, en: c.scenes.find((s) => s.id === 'journey').en })}
            <h2 class="h1" data-in="lines">${lines(c.scenes.find((s) => s.id === 'journey').title)}</h2>
        </div>`,
    pose: () => ({}),
};
