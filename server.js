const mongoose = require("mongoose");
const express = require("express");
const cors = require("cors");

const app = express();

app.use(express.json());
app.use(cors());

// MongoDB
mongoose.connect("mongodb+srv://treasoner:FourSeasons1@cluster0.eds50no.mongodb.net/marinaDB?retryWrites=true&w=majority")
  .then(() => console.log("Connected to MongoDB ✅"))
  .catch(err => console.log(err));

// MODELS
const Toy = mongoose.model("Toy", {
  name: String
});

const Booking = mongoose.model("Booking", {
  guestName: String,
  toyId: String,
  startTime: Date,
  duration: Number
});

const Waitlist = mongoose.model("Waitlist", {
  guestName: String,
  toyId: String,
  createdAt: Date
});

// HELPER (FIXED TIME)
function isActive(b) {
  const now = new Date();
  const end = new Date(new Date(b.startTime).getTime() + b.duration * 60000);
  return now < end;
}

// ROUTES

app.get("/toys", async (req, res) => {
  res.json(await Toy.find());
});

app.post("/toys", async (req, res) => {
  await Toy.create({ name: req.body.name });
  res.send("Toy added!");
});

// BOOK
app.post("/book", async (req, res) => {
  const { guestName, toyId, duration } = req.body;

  const bookings = await Booking.find();
  const active = bookings.find(b => isActive(b) && String(b.toyId) === String(toyId));

  if (active) {
    await Waitlist.create({
      guestName,
      toyId,
      createdAt: new Date()
    });
    return res.send("Added to waitlist");
  }

  await Booking.create({
    guestName,
    toyId,
    duration,
    startTime: new Date()
  });

  res.send("Booking started!");
});

// ACTIVE BOOKINGS
app.get("/active-bookings", async (req, res) => {
  const bookings = await Booking.find();
  res.json(bookings.filter(isActive));
});

// WAITLIST
app.get("/waitlist/:toyId", async (req, res) => {
  const list = await Waitlist.find({ toyId: req.params.toyId })
    .sort({ createdAt: 1 });
  res.json(list);
});

// 🔴 END BOOKING (FIXED)
app.post("/end-booking", async (req, res) => {
  const { bookingId } = req.body;

  console.log("Deleting booking:", bookingId);

  if (!bookingId) {
    return res.status(400).send("Missing bookingId");
  }

  const result = await Booking.findByIdAndDelete(bookingId);

  if (!result) {
    return res.status(404).send("Booking not found");
  }

  res.send("Booking deleted successfully");
});

// 🟢 START FROM WAITLIST
app.post("/start-from-waitlist", async (req, res) => {
  const { waitlistId, duration } = req.body;

  const entry = await Waitlist.findById(waitlistId);
  if (!entry) return res.status(404).send("Not found");

  const bookings = await Booking.find();
  const active = bookings.find(b =>
    String(b.toyId) === String(entry.toyId) && isActive(b)
  );

  if (active) return res.status(400).send("Toy still in use");

  await Booking.create({
    guestName: entry.guestName,
    toyId: entry.toyId,
    duration,
    startTime: new Date()
  });

  await Waitlist.deleteOne({ _id: waitlistId });

  res.send("Booking started");
});

// SERVER
app.listen(3000, () => {
  console.log("Server running on port 3000");
});