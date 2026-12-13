/* Placeholder scene: identity */
import { kicker, lines } from '../lib/util.js';

export default {
    id: 'identity',
    steps: 1,
    render: (c) => `
        <div class="copy">
            ${kicker({ ar: c.scenes.find((s) => s.id === 'identity').title, en: c.scenes.find((s) => s.id === 'identity').en })}
            <h2 class="h1" data-in="lines">${lines(c.scenes.find((s) => s.id === 'identity').title)}</h2>
        </div>`,
    pose: () => ({}),
};
