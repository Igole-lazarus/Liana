const express = require("express");
const multer = require("multer");
const Project = require("../models/Project");
const authAdmin = require("../middleware/authAdmin");
const { upload, cloudinary } = require("../config/cloudinary");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const projects = await Project.find().sort({ createdAt: -1 });
    return res.json(projects);
  } catch (err) {
    console.error("Failed to load projects:", err.message);
    return res.status(500).json({ message: "Failed to load projects" });
  }
});

router.post(
  "/",
  authAdmin,
  (req, res, next) => {
    upload.array("media", 20)(req, res, (err) => {
      if (!err) {
        return next();
      }

      if (req.aborted || res.destroyed) {
        return;
      }

      if (err instanceof multer.MulterError) {
        const status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        const message =
          err.code === "LIMIT_FILE_SIZE"
            ? "Media file exceeds the 100 MB upload limit"
            : err.message;
        return res.status(status).json({ message });
      }

      const providerMessage = err.error?.message || err.message || "Unknown Cloudinary error";
      console.error("Media upload provider error:", providerMessage);
      const message = /cloud_name mismatch/i.test(providerMessage)
        ? "Cloudinary configuration mismatch. Check that CLOUDINARY_CLOUD_NAME matches the API key and secret from the same Cloudinary account."
        : "Cloudinary could not process one of the selected files. Check the file format and size, then try again.";
      return res.status(502).json({ message });
    });
  },
  async (req, res) => {
    try {
      const files = req.files || [];
      if (files.length === 0) {
        return res.status(400).json({ message: "At least one image or video is required (field: media)" });
      }

      const album = typeof req.body.album === "string" ? req.body.album.trim() : "";
      if (files.length > 1 && files.some((file) => !file.mimetype.startsWith("image/"))) {
        return res.status(400).json({ message: "Upload either one video or multiple photos, not both." });
      }
      if (files.length > 1 && !album) {
        return res.status(400).json({ message: "An album name is required when uploading multiple photos." });
      }

      const projects = files.map((file) => {
        const isVideo = file.mimetype.startsWith("video/");
        return {
          title: req.body.title || "Untitled",
          description: req.body.description || "",
          category: req.body.category || "General",
          album: isVideo ? "" : album,
          mediaUrl: file.path,
          mediaType: isVideo ? "video" : "image",
          publicId: file.filename,
        };
      });

      const createdProjects =
        projects.length === 1
          ? [await Project.create(projects[0])]
          : await Project.insertMany(projects);

      return res.status(201).json(createdProjects.length === 1 ? createdProjects[0] : createdProjects);
    } catch (err) {
      console.error("Project upload failed:", err.message);
      return res.status(500).json({ message: "Upload failed", error: err.message });
    }
  }
);

router.delete("/:id", authAdmin, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    await cloudinary.uploader.destroy(project.publicId, {
      resource_type: project.mediaType,
    });

    await project.deleteOne();
    return res.json({ message: "Deleted" });
  } catch (err) {
    console.error("Project deletion failed:", err.message);
    return res.status(500).json({ message: "Delete failed" });
  }
});

module.exports = router;
