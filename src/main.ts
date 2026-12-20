// Backward-compatible local entry point; Compose uses explicit web/mobile files.
import { bootstrapApi } from './api-bootstrap';

void bootstrapApi('web');
