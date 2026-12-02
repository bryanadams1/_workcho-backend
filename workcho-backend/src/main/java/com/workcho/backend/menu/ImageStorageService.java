
package com.workcho.backend.menu;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class ImageStorageService {

    private static final long MAX_FILE_SIZE = 5L * 1024 * 1024;
    private static final long MAX_PIXELS = 25_000_000L;

    private static final Set<String> ALLOWED_TYPES = Set.of(
            "image/jpeg",
            "image/png",
            "image/gif"
    );

    @Value("${workcho.upload-dir:./uploads}")
    private String uploadDirectory;

    public String store(MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException(
                    "Please select an image."
            );
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new IllegalArgumentException(
                    "Image size cannot exceed 5 MB."
            );
        }

        String contentType = file.getContentType();

        if (contentType == null ||
                !ALLOWED_TYPES.contains(contentType.toLowerCase(Locale.ROOT))) {

            throw new IllegalArgumentException(
                    "Only JPEG, PNG and GIF images are supported."
            );
        }

        try {
            byte[] imageBytes = file.getBytes();

            validateImage(imageBytes);

            String extension = switch (
                    contentType.toLowerCase(Locale.ROOT)) {
                case "image/jpeg" -> ".jpg";
                case "image/png" -> ".png";
                case "image/gif" -> ".gif";
                default -> throw new IllegalArgumentException(
                        "Unsupported image format."
                );
            };

            String filename = UUID.randomUUID() + extension;

            Path directory = Path.of(uploadDirectory)
                    .toAbsolutePath()
                    .normalize();

            Files.createDirectories(directory);

            Path destination = directory.resolve(filename)
                    .normalize();

            if (!destination.getParent().equals(directory)) {
                throw new IllegalArgumentException(
                        "Invalid image destination."
                );
            }

            Files.write(
                    destination,
                    imageBytes,
                    StandardOpenOption.CREATE_NEW,
                    StandardOpenOption.WRITE
            );

            return filename;

        } catch (IOException exception) {
            throw new IllegalStateException(
                    "Could not store the uploaded image.",
                    exception
            );
        }
    }

    private void validateImage(byte[] imageBytes) throws IOException {

        try (ImageInputStream input = ImageIO.createImageInputStream(
                new ByteArrayInputStream(imageBytes))) {

            if (input == null) {
                throw new IllegalArgumentException(
                        "The uploaded file is not a valid image."
                );
            }

            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);

            if (!readers.hasNext()) {
                throw new IllegalArgumentException(
                        "The uploaded file is not a supported image."
                );
            }

            ImageReader reader = readers.next();

            try {
                reader.setInput(input);

                int width = reader.getWidth(0);
                int height = reader.getHeight(0);

                if (width <= 0 || height <= 0 ||
                        width > 8000 || height > 8000 ||
                        (long) width * height > MAX_PIXELS) {

                    throw new IllegalArgumentException(
                            "Image dimensions are too large."
                    );
                }

            } finally {
                reader.dispose();
            }
        }
    }

    public void delete(String filename) {

        if (filename == null || filename.isBlank()) {
            return;
        }

        try {
            Path directory = Path.of(uploadDirectory)
                    .toAbsolutePath()
                    .normalize();

            Path file = directory.resolve(filename).normalize();

            if (file.getParent().equals(directory)) {
                Files.deleteIfExists(file);
            }

        } catch (IOException exception) {
            throw new IllegalStateException(
                    "Could not delete the uploaded image.",
                    exception
            );
        }
    }
}
