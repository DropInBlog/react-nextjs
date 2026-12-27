import * as fs from 'fs-extra';
import * as path from 'path';
import chalk from 'chalk';

// Next.js reads routes from src/ only when the project root has no app or pages folder.
async function getRoutesRoot(targetDir: string) {
  const hasRoutes = async (dir: string) =>
    (await fs.pathExists(path.join(dir, 'app'))) || (await fs.pathExists(path.join(dir, 'pages')));
  const srcDir = path.join(targetDir, 'src');
  return !(await hasRoutes(targetDir)) && (await hasRoutes(srcDir)) ? srcDir : targetDir;
}

async function usesCacheComponents(targetDir: string) {
  for (const extension of ['ts', 'mts', 'js', 'mjs']) {
    const configPath = path.join(targetDir, `next.config.${extension}`);
    if (await fs.pathExists(configPath)) {
      return /^(?!\s*\/\/).*cacheComponents\s*:\s*true/m.test(await fs.readFile(configPath, 'utf8'));
    }
  }
  return false;
}

export async function installTemplates(routerType: string, targetDir: string) {
  if (routerType !== 'app' && routerType !== 'pages') {
    throw new Error('Router type must be either "app" or "pages"');
  }

  console.log(chalk.blue(`Installing DropInBlog templates for ${routerType} router...`));

  const packageRoot = path.join(__dirname, '..');
  // Prefer templates at package root; fall back to dist/templates for packages that only publish dist
  const candidates = [
    path.join(packageRoot, 'templates', `${routerType}-router`),
    path.join(packageRoot, 'dist', 'templates', `${routerType}-router`),
  ];
  const templatesDir = (await Promise.all(candidates.map((p) => fs.pathExists(p)))).reduce<string | null>((acc, exists, idx) => {
    return acc ?? (exists ? candidates[idx] : null);
  }, null) ?? candidates[0];
  const targetBlogDir = path.join(await getRoutesRoot(targetDir), routerType, 'blog');

  if (!await fs.pathExists(templatesDir)) {
    throw new Error(`Templates directory not found: ${templatesDir}`);
  }

  if (await fs.pathExists(targetBlogDir)) {
    console.log(chalk.yellow(`Warning: ${targetBlogDir} already exists. It will be overwritten.`));
  }

  await fs.ensureDir(targetBlogDir);
  // A loading boundary sends the response before a missing post is known, so
  // it turns a real 404 into a 200. Add it only where the build requires it.
  const withLoading = await usesCacheComponents(targetDir);
  await fs.copy(templatesDir + '/blog', targetBlogDir, {
    overwrite: true,
    filter: (src) => withLoading || path.basename(src) !== 'loading.tsx',
  });

  console.log(chalk.green(`✓ Templates installed in ${targetBlogDir}`));
  console.log(chalk.cyan('\nNext steps:'));
  console.log('1. Configure your DropInBlog API credentials in environment variables:');
  console.log('   DROPINBLOG_BLOG_ID=your-blog-id');
  console.log('   DROPINBLOG_API_KEY=your-api-key');
  console.log('2. Install dependencies: npm install @dropinblog/react-nextjs @dropinblog/react-core');
  console.log('3. Start your Next.js development server');
  console.log('4. Visit http://localhost:3000/blog to see your blog');
}
