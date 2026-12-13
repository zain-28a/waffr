/* Placeholder scene: features */
import { kicker, lines } from '../lib/util.js';

export default {
    id: 'features',
    steps: 1,
    render: (c) => `
        <div class="copy">
            ${kicker({ ar: c.scenes.find((s) => s.id === 'features').title, en: c.scenes.find((s) => s.id === 'features').en })}
            <h2 class="h1" data-in="lines">${lines(c.scenes.find((s) => s.id === 'features').title)}</h2>
        </div>`,
    pose: () => ({}),
};
