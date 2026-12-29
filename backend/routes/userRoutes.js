
const express = require("express");
const protect = require("../middleware/authMiddleware");
const playerOnly = require("../middleware/playerMiddleware");

const router = express.Router();

// GET logged-in user's profile
router.get("/me", protect, playerOnly, (req, res) => {
    res.json({
        success: true,
        message: "Profile fetched successfully",
        user: {
            id: req.user._id,
            name: req.user.name,
            email: req.user.email,
            phone: req.user.phone,
            role: req.user.role,
            createdAt: req.user.createdAt,
            profilePic: req.user.profilePic,
            skillLevel: req.user.skillLevel,
            location: req.user.location,
            bio: req.user.bio
        }
    });
});

// UPDATE player profile

router.put("/me", protect, playerOnly, async (req, res) => {
    try {
        const allowedFields = [
            "name",
            "skillLevel",
            "location",
            "phone",
            "bio",
            "preferredPosition",
            "profilePic"
        ];

        const updates = req.body;

        const invalidFields = Object.keys(updates).filter(
            field => !allowedFields.includes(field)
        );

        if (invalidFields.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid profile fields",
                invalidFields
            });
        }

        for (const field of Object.keys(updates)) {
            if (typeof updates[field] !== "string") {
                return res.status(400).json({
                    success: false,
                    message: `${field} must be a string`
                });
            }

            req.user[field] = updates[field].trim();
        }

        await req.user.save();

        res.json({
            success: true,
            message: "Profile updated successfully",
            user: {
                id: req.user._id,
                name: req.user.name,
                email: req.user.email,
                skillLevel: req.user.skillLevel,
                location: req.user.location,
                phone: req.user.phone,
                bio: req.user.bio,
                preferredPosition: req.user.preferredPosition,
                profilePic: req.user.profilePic
            }
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;
