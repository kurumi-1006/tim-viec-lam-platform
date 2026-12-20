import { AiModule } from './modules/ai/ai.module';
import { AppModule } from './app.module';

describe('AppModule', () => {
  it('registers the AI endpoints for the web API', () => {
    const importedModules = Reflect.getMetadata('imports', AppModule) as unknown[];

    expect(importedModules).toContain(AiModule);
  });
});
