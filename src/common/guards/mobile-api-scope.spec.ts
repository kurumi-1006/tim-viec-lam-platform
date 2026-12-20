import { NotFoundException } from '@nestjs/common';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { WebApiOnlyGuard } from './web-api-only.guard';

function source(path: string) {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

function routeHasGuard(text: string, methodName: string) {
  const index = text.indexOf(`${methodName}(`);
  if (index < 0) return false;
  const before = text.slice(0, index);
  const start = Math.max(
    before.lastIndexOf('@Get'),
    before.lastIndexOf('@Post'),
    before.lastIndexOf('@Patch'),
    before.lastIndexOf('@Delete'),
  );
  return before.slice(start).includes('WebApiOnlyGuard');
}

describe('candidate Mobile API scope', () => {
  const previousSurface = process.env.API_SURFACE;

  afterEach(() => {
    if (previousSurface === undefined) delete process.env.API_SURFACE;
    else process.env.API_SURFACE = previousSurface;
  });

  it('rejects Web-only operations on the mobile API surface', () => {
    process.env.API_SURFACE = 'mobile';
    expect(() => new WebApiOnlyGuard().canActivate()).toThrow(NotFoundException);
    process.env.API_SURFACE = 'web';
    expect(new WebApiOnlyGuard().canActivate()).toBe(true);
  });

  it('keeps recruiter controllers guarded on mobile', () => {
    const guardedRoutes: Array<[string, string]> = [
      ['src/modules/marketplace/controllers/jobs.controller.ts', 'mine'],
      ['src/modules/marketplace/controllers/jobs.controller.ts', 'create'],
      ['src/modules/marketplace/controllers/jobs.controller.ts', 'update'],
      ['src/modules/marketplace/controllers/jobs.controller.ts', 'publish'],
      ['src/modules/marketplace/controllers/jobs.controller.ts', 'pause'],
      ['src/modules/marketplace/controllers/jobs.controller.ts', 'resume'],
      ['src/modules/marketplace/controllers/jobs.controller.ts', 'cancel'],
      ['src/modules/marketplace/controllers/jobs.controller.ts', 'savedSearches'],
      ['src/modules/marketplace/controllers/jobs.controller.ts', 'saveSearch'],
      ['src/modules/hiring/hiring.controller.ts', 'forJob'],
      ['src/modules/hiring/hiring.controller.ts', 'interview'],
      ['src/modules/auth/controllers/auth.controller.ts', 'mode'],
      ['src/modules/profiles/controllers/profiles.controller.ts', 'updateClient'],
      ['src/modules/profiles/controllers/profiles.controller.ts', 'requestClientVerification'],
      ['src/modules/profiles/controllers/profiles.controller.ts', 'uploadCompanyLogo'],
    ];

    for (const [path, method] of guardedRoutes) {
      if (!routeHasGuard(source(path), method)) {
        throw new Error(`Missing mobile guard for ${path}#${method}`);
      }
    }
  });

  it('removes low-value account entries and saved-search UI from Android', () => {
    const account = source('mobile/app/src/main/res/layout/profile_account_home.xml');
    const jobs = source('mobile/app/src/main/res/layout/fragment_jobs.xml');
    const profile = source('mobile/app/src/main/java/com/timkiemvieclam/fragment/ProfileFragment.java');
    for (const removedId of ['menu_saved_jobs', 'menu_saved_searches', 'menu_profile_views']) {
      expect(account).not.toContain(removedId);
    }
    expect(jobs).not.toContain('save_search_button');
    expect(profile).not.toContain('menu_profile_views');
    expect(profile).not.toContain('showPage("views")');
    expect(existsSync(join(process.cwd(), 'mobile/app/src/main/java/com/timkiemvieclam/fragment/JobSavedSearchDialog.java'))).toBe(false);
  });

  it('keeps candidate withdrawal but blocks recruiter application statuses', () => {
    const hiring = source('src/modules/hiring/hiring.controller.ts');
    const statusIndex = hiring.indexOf("@Patch('applications/:id/status')");
    const nextGuard = hiring.indexOf('\n  @UseGuards', statusIndex);
    const statusMethod = hiring.slice(statusIndex, nextGuard);
    expect(statusMethod).toContain("dto.status !== 'WITHDRAWN'");
    expect(statusMethod).toContain('this.hiring.updateStatus');
    expect(statusMethod).not.toContain('WebApiOnlyGuard');
  });

  it('does not mount web-only bounded contexts in its root module', () => {
    const mobileModule = source('src/mobile-app.module.ts');
    for (const webOnlyModule of [
      'ContractsModule',
      'BillingModule',
      'ChatModule',
      'ReviewsModule',
      'AdminModule',
      'PaymentsModule',
    ]) {
      expect(mobileModule).not.toContain(`import { ${webOnlyModule} }`);
    }
  });
});
