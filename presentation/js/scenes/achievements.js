/* Placeholder scene: achievements */
import { kicker, lines } from '../lib/util.js';

export default {
    id: 'achievements',
    steps: 1,
    render: (c) => `
        <div class="copy">
            ${kicker({ ar: c.scenes.find((s) => s.id === 'achievements').title, en: c.scenes.find((s) => s.id === 'achievements').en })}
            <h2 class="h1" data-in="lines">${lines(c.scenes.find((s) => s.id === 'achievements').title)}</h2>
        </div>`,
    pose: () => ({}),
};
