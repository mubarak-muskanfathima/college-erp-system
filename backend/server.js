const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();

/* ================= MIDDLEWARE ================= */

app.use(cors());
app.use(express.json());

/* ================= DATABASE ================= */

mongoose.connect(
  "mongodb://127.0.0.1:27017/midmarks"
)
.then(() => {

  console.log("MongoDB Connected ✅");

  createDefaultUsers();

})
.catch((err) => console.log(err));

/* ================= MODELS ================= */

const User = mongoose.model("User", {

  username: String,

  password: String,

  role: String,
});

const Student = mongoose.model("Student", {

  rollNo: String,

  name: String,

  branch: String,

  semester: Number,

  section: String,
});

const Marks = mongoose.model("Marks", {

  rollNo: String,

  subject: String,

  mid1: Number,

  mid2: Number,

  assignment: Number,

  finalMarks: Number,

  status: {
    type: String,
    default: "pending",
  },
});
const Attendance = mongoose.model(
  "Attendance",
  {
    rollNo: String,

    subject: String,

    date: String,

    status: String,
  }
);
const Notice = mongoose.model(
  "Notice",
  {
    title: String,

    message: String,

    date: String,
  }
);
/* ================= DEFAULT USERS ================= */

const createDefaultUsers = async () => {

  const users = [

    {
      username: "admin1",
      password: "1234",
      role: "admin"
    },

    {
      username: "faculty1",
      password: "1234",
      role: "faculty"
    },

    {
      username: "hod1",
      password: "1234",
      role: "hod"
    },

    {
      username: "student1",
      password: "1234",
      role: "student"
    },
  ];

  for (let u of users) {

    const existing =
      await User.findOne({
        username: u.username
      });

    if (!existing) {

      const hashedPassword =
        await bcrypt.hash(
          u.password,
          10
        );

      await User.create({

        username: u.username,

        password: hashedPassword,

        role: u.role,
      });

      console.log(
        `${u.role} created ✅`
      );
    }
  }
};

/* ================= AUTH ================= */

app.post("/login", async (req, res) => {

  try {

    const user =
      await User.findOne({
        username: req.body.username,
      });

    if (!user) {

      return res
      .status(401)
      .json({
        message: "User not found",
      });
    }

    const valid =
      await bcrypt.compare(
        req.body.password,
        user.password
      );

    if (!valid) {

      return res
      .status(401)
      .json({
        message: "Invalid password",
      });
    }

    const token = jwt.sign(
      {
        role: user.role,
      },
      "SECRET"
    );

    res.json({

      token,

      role: user.role,
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: "Server Error",
    });
  }
});

/* ================= MIDDLEWARE ================= */

const auth =
(roles = []) =>
(req, res, next) => {

  const token =
    req.headers.authorization;

  if (!token) {

    return res
    .status(401)
    .send("No Token");
  }

  try {

    const decoded =
      jwt.verify(
        token,
        "SECRET"
      );

    if (
      roles.length &&
      !roles.includes(decoded.role)
    ) {

      return res
      .status(403)
      .send("Unauthorized");
    }

    req.user = decoded;

    next();

  } catch {

    res
    .status(401)
    .send("Invalid Token");
  }
};

/* ================= CALCULATION ================= */

function calculate(
  mid1,
  mid2,
  assignment
) {

  const best =
    Math.max(mid1, mid2);

  const second =
    Math.min(mid1, mid2);

  return Math.round(

    best * 0.8 +

    second * 0.2 +

    assignment
  );
}
// Add Notice

app.post(
  "/notice",

  auth(["admin", "hod"]),

  async (req, res) => {

    try {

      await Notice.create(
        req.body
      );

      res.send(
        "Notice Added"
      );

    } catch {

      res
      .status(500)
      .send("Error");
    }
  }
);


/* ================= ADMIN ================= */

app.post(
  "/students",

  auth(["admin"]),

  async (req, res) => {

    try {

      await Student.create(
        req.body
      );

      res.send(
        "Student Added ✅"
      );

    } catch {

      res.status(500).send(
        "Error Adding Student"
      );
    }
  }
);

/* ================= FACULTY ================= */

app.post(
  "/marks",

  auth(["faculty"]),

  async (req, res) => {

    try {

      const {

        mid1,

        mid2,

        assignment,

      } = req.body;

      if (

        mid1 > 25 ||

        mid2 > 25 ||

        assignment > 5

      ) {

        return res.send(
          "Invalid Marks"
        );
      }

      const finalMarks =
        calculate(
          mid1,
          mid2,
          assignment
        );

      await Marks.create({

        ...req.body,

        finalMarks,
      });

      res.send(
        "Marks Submitted ✅"
      );

    } catch {

      res.status(500).send(
        "Error Submitting Marks"
      );
    }
  }
);

/* ================= HOD ================= */
// Faculty Attendance

app.post(
  "/attendance",

  auth(["faculty"]),

  async (req, res) => {

    try {

      await Attendance.create(
        req.body
      );

      res.send(
        "Attendance Added"
      );

    } catch {

      res
      .status(500)
      .send("Error");
    }
  }
);

// Student Attendance

app.get(
  "/attendance/:rollNo",

  auth(["student"]),

  async (req, res) => {

    try {

      const data =
        await Attendance.find({

          rollNo:
            req.params.rollNo
        });

      res.json(data);

    } catch {

      res
      .status(500)
      .send("Error");
    }
  }
);
app.put(
  "/marks/:id/approve",

  auth(["hod"]),

  async (req, res) => {

    try {

      await Marks.findByIdAndUpdate(

        req.params.id,

        {
          status: "approved"
        }
      );

      res.send(
        "Approved ✅"
      );

    } catch {

      res.status(500).send(
        "Approval Failed"
      );
    }
  }
);

/* ================= STUDENT ================= */

app.get(
  "/marks/:rollNo",

  auth(["student"]),

  async (req, res) => {

    try {

      const data =
        await Marks.find({

          rollNo:
            req.params.rollNo,
        });

      res.json(data);

    } catch {

      res.status(500).send(
        "Cannot Load Marks"
      );
    }
  }
);

/* ================= REPORTS ================= */

app.get(
  "/reports",

  auth(["admin", "hod"]),

  async (req, res) => {

    try {

      const data =
        await Marks.find();

      res.json(data);

    } catch {

      res.status(500).send(
        "Cannot Load Reports"
      );
    }
  }
);
// Get Notices

app.get(
  "/notice",

  async (req, res) => {

    try {

      const data =
        await Notice.find();

      res.json(data);

    } catch {

      res
      .status(500)
      .send("Error");
    }
  }
);
/* ================= START ================= */

app.listen(5000, () => {

  console.log(
    "Server running on 5000 🚀"
  );
});