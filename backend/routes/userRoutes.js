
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
            role: req.user.role,
            upiId: req.user.upiId || "",
            createdAt: req.user.createdAt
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
            "preferredPosition"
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
                upiId: req.user.upiId || ""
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
