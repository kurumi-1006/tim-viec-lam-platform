package com.timkiemvieclam.helper;

import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertThrows;

public class UploadMimeTest {
    @Test public void recognizesPdfAndDocxForResumeUploads() {
        assertEquals("application/pdf", UploadMime.detect(
                new byte[]{0x25, 0x50, 0x44, 0x46, 0x2d, 0x31}, false, "unsupported"));
        assertEquals("application/vnd.openxmlformats-officedocument.wordprocessingml.document", UploadMime.detect(
                new byte[]{0x50, 0x4b, 0x03, 0x04, 0x00}, false, "unsupported"));
    }

    @Test public void recognizesAllowedImageSignatures() {
        assertEquals("image/png", UploadMime.detect(
                new byte[]{(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a}, true, "unsupported"));
        assertEquals("image/jpeg", UploadMime.detect(
                new byte[]{(byte) 0xff, (byte) 0xd8, (byte) 0xff, 0x00}, true, "unsupported"));
        assertEquals("image/webp", UploadMime.detect(
                new byte[]{'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'P'}, true, "unsupported"));
    }

    @Test public void rejectsImagesAsResumesAndDocumentsAsImages() {
        assertThrows(IllegalArgumentException.class, () -> UploadMime.detect(
                new byte[]{(byte) 0xff, (byte) 0xd8, (byte) 0xff}, false, "wrong type"));
        assertThrows(IllegalArgumentException.class, () -> UploadMime.detect(
                new byte[]{0x25, 0x50, 0x44, 0x46, 0x2d}, true, "wrong type"));
    }

    @Test public void rejectsUnknownAndEmptySignatures() {
        assertThrows(IllegalArgumentException.class, () -> UploadMime.detect(
                new byte[]{0x00, 0x01, 0x02}, false, "unsupported"));
        assertThrows(IllegalArgumentException.class, () -> UploadMime.detect(
                new byte[0], true, "unsupported"));
    }
}
