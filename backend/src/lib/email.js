import nodemailer from 'nodemailer';
import { config } from './config.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const rs = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;
const fill = (tpl, vars) => String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

let transport = null;

/** Never throws: a mail problem must not fail an order that is already saved. */
export const sendMail = async ({ to, subject, html, replyTo, brand = 'Mystic Blooms' }) => {
  if (!to) return false;
  if (!config.smtp) {
    console.warn(`Email not sent (SMTP is not configured): "${subject}"`);
    return false;
  }
  try {
    transport ??= nodemailer.createTransport({ ...config.smtp, connectionTimeout: 8000, socketTimeout: 12000 });
    await transport.sendMail({
      from: { name: brand, address: config.mailFrom }, to: { name: '', address: to }, replyTo: replyTo || undefined, subject,
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#2d2228;line-height:1.6"><h2 style="color:#a64d6a">${esc(brand)}</h2>${html}</div>`,
    });
    return true;
  } catch (e) {
    console.error(`Email failed: "${subject}":`, e.message);
    return false;
  }
};

const itemsTable = (o) => `<table style="width:100%;border-collapse:collapse;font-size:14px">${o.items
  .map((i) => `<tr><td style="padding:6px 0;border-bottom:1px solid #ecdde3">${i.quantity} × ${esc(i.name)}${Object.keys(i.options).length ? `<br><small>${esc(Object.entries(i.options).map(([k, v]) => `${k}: ${v}`).join(', '))}</small>` : ''}</td><td style="text-align:right;border-bottom:1px solid #ecdde3">${rs(i.lineTotal)}</td></tr>`)
  .join('')}<tr><td style="padding-top:8px">Delivery</td><td style="text-align:right">${rs(o.deliveryFee)}</td></tr>${o.discount ? `<tr><td>Discount</td><td style="text-align:right">− ${rs(o.discount)}</td></tr>` : ''}<tr><td><strong>Total</strong></td><td style="text-align:right"><strong>${rs(o.total)}</strong></td></tr></table>`;

const vars = (o) => ({ name: o.customer.name.split(' ')[0], orderNumber: o.orderNumber, status: o.status });

export const orderEmails = (order, s) => {
  const brand = s.businessName;
  const method = s.paymentMethods.find((m) => m.id === order.payment.method);
  const pay = order.payment.method !== 'cod' && method ? `<p><strong>${esc(method.label)}</strong><br>${esc(method.instructions).replace(/\n/g, '<br>')}</p>` : '';
  return Promise.all([
    sendMail({
      to: order.customer.email, brand, replyTo: s.contact.email, subject: `Order ${order.orderNumber} received`,
      html: `<p>${esc(fill(s.notifications.orderConfirmation, vars(order)))}</p>${itemsTable(order)}${pay}<p>Requested delivery: <strong>${esc(order.requestedDate)}</strong></p><p><a href="${esc(config.siteUrl)}/track-order">Track your order</a></p>`,
    }),
    sendMail({
      to: s.notifications.adminEmail, brand, subject: `New order ${order.orderNumber}: ${rs(order.total)}`,
      html: `<p><strong>${esc(order.customer.name)}</strong> · ${esc(order.customer.phone)} · ${esc(order.shipping.city)}<br>Deliver on ${esc(order.requestedDate)} · ${esc(order.payment.method)}</p>${itemsTable(order)}<p><a href="${esc(config.siteUrl)}/admin/orders/${order._id}">Open in admin</a></p>`,
    }),
  ]);
};

export const statusEmail = (order, note, s) =>
  sendMail({
    to: order.customer.email, brand: s.businessName, replyTo: s.contact.email, subject: `Order ${order.orderNumber}: ${order.status}`,
    html: `<p>${esc(fill(s.notifications.statusUpdate, vars(order)))}</p>${note ? `<p>${esc(note)}</p>` : ''}${order.courier?.tracking ? `<p>Courier: ${esc(order.courier.name)} #${esc(order.courier.tracking)}</p>` : ''}<p><a href="${esc(config.siteUrl)}/track-order">Track your order</a></p>`,
  });

export const enquiryEmail = (e, s) =>
  sendMail({
    to: s.notifications.adminEmail, brand: s.businessName, replyTo: e.email, subject: e.type === 'custom' ? 'New custom order request' : 'New contact message',
    html: `<p><strong>${esc(e.name)}</strong> ${esc(e.phone)} ${esc(e.email)}</p><p>${esc(e.subject || e.occasion)}</p><p>${esc(e.message).replace(/\n/g, '<br>')}</p><p><a href="${esc(config.siteUrl)}/admin/enquiries">Open in admin</a></p>`,
  });

export const resetEmail = async (user, link) => {
  const sent = await sendMail({
    to: user.email, subject: 'Reset your password',
    html: `<p>Hi ${esc(user.name.split(' ')[0])},</p><p><a href="${esc(link)}">Choose a new password</a>. This link works for 1 hour.</p><p>If you did not ask for this, ignore this email.</p>`,
  });
  if (!sent && !config.production) console.info(`[dev] Password reset link: ${link}`);
};
