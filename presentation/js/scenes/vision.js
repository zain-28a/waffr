/* Placeholder scene: vision */
import { kicker, lines } from '../lib/util.js';

export default {
    id: 'vision',
    steps: 1,
    render: (c) => `
        <div class="copy">
            ${kicker({ ar: c.scenes.find((s) => s.id === 'vision').title, en: c.scenes.find((s) => s.id === 'vision').en })}
            <h2 class="h1" data-in="lines">${lines(c.scenes.find((s) => s.id === 'vision').title)}</h2>
        </div>`,
    pose: () => ({}),
};
