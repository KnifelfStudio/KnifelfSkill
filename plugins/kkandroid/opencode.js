// OpenCode entry: registers this plugin's skills/ folder. The core plugin and every pack carry the same file, because a pack installs alone.
// OpenCode 1 calls server() and scans the folder itself; OpenCode 2 calls setup() and takes each skill as an object.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(root, 'skills');

const skills = fs.readdirSync(dir).map((id) => {
  const file = path.join(dir, id, 'SKILL.md');
  const [, head, content] = fs.readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  const field = (key) => (head.match(new RegExp(`^${key}: *(.*)$`, 'm')) || [])[1];
  return { id, name: id, description: field('description'), path: file, content, autoinvoke: field('disable-model-invocation') !== 'true' };
});

export default {
  id: JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).name,
  setup: (ctx) => ctx.skill.transform((editor) => skills.forEach((skill) => editor.add(skill))),
  server: async () => ({
    config: async (config) => {
      config.skills = { ...config.skills, paths: [...((config.skills || {}).paths || []), dir] };
      // OpenCode 1 ignores disable-model-invocation; a deny hides the skill from the model and leaves /<skill> to the user.
      const manual = Object.fromEntries(skills.filter((s) => !s.autoinvoke).map((s) => [s.id, 'deny']));
      const rule = (config.permission || {}).skill;
      config.permission = { ...config.permission, skill: { ...(typeof rule === 'string' ? { '*': rule } : rule), ...manual } };
    },
  }),
};
