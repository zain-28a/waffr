/* Placeholder scene: timeline */
import { kicker, lines } from '../lib/util.js';

export default {
    id: 'timeline',
    steps: 1,
    render: (c) => `
        <div class="copy">
            ${kicker({ ar: c.scenes.find((s) => s.id === 'timeline').title, en: c.scenes.find((s) => s.id === 'timeline').en })}
            <h2 class="h1" data-in="lines">${lines(c.scenes.find((s) => s.id === 'timeline').title)}</h2>
        </div>`,
    pose: () => ({}),
};
