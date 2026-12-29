const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
});

const sendVerificationEmail = async (email, otp) => {
  return transporter.sendMail({
    from: `"ConnectX" <${process.env.MAIL_USER}>`,
    to: email,
    subject: "ConnectX Email Verification",
    text: `Your ConnectX verification code is ${otp}. This code expires in 5 minutes.`,
    html: `
            <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto;">
                <h2>Welcome to ConnectX</h2>
                <p>Your email verification code is:</p>
                <h1 style="letter-spacing: 8px;">${otp}</h1>
                <p>This code expires in 5 minutes.</p>
                <p>If you did not request this code, please ignore this email.</p>
            </div>
        `,
  });
};

module.exports = { sendVerificationEmail };
