import { db, FieldValue } from '../firebase/config.js';
import { S } from '../state/store.js';

// PHASE 2: AVAILABLE -> Withdraw Request -> HELD -> Owner Approve -> PAID
// Reseller mengajukan (wallet_held bertambah, wallet_balance TIDAK berubah).
// Owner memutuskan: tandai sudah transfer (PAID, wallet_balance & wallet_held
// sama-sama berkurang) atau tolak (REJECTED, wallet_held dilepas saja).
export async function requestWithdrawal(amount, bank) {
  await db.runTransaction(async tx => {
    const uref = db.collection('users').doc(S.user.uid);
    const snap = await tx.get(uref);
    const d = snap.data();
    const curAvailable = (d.wallet_balance || 0) - (d.wallet_held || 0);
    if (amount > curAvailable) throw new Error('Saldo tersedia tidak mencukupi (mungkin ada penarikan lain yang baru diajukan)');
    tx.update(uref, { wallet_held: FieldValue.increment(amount) });
    tx.set(uref.collection('wallet_tx').doc(), { type: 'withdraw', amount, bank_info: bank, status: 'pending', created_at: FieldValue.serverTimestamp() });
  });
}

export async function fetchPendingWithdrawals() {
  return db.collectionGroup('wallet_tx')
    .where('type', '==', 'withdraw').where('status', '==', 'pending')
    .orderBy('created_at', 'asc').get();
}

export async function approveWithdrawal(resellerId, txId, amount) {
  const uref = db.collection('users').doc(resellerId);
  const txref = uref.collection('wallet_tx').doc(txId);
  await db.runTransaction(async tx => {
    const snap = await tx.get(txref);
    if (!snap.exists || snap.data().status !== 'pending') throw new Error('Permintaan ini sudah diproses sebelumnya');
    tx.update(uref, { wallet_balance: FieldValue.increment(-amount), wallet_held: FieldValue.increment(-amount) });
    tx.update(txref, { status: 'paid', processed_at: FieldValue.serverTimestamp() });
  });
}

export async function rejectWithdrawal(resellerId, txId, amount, reason) {
  const uref = db.collection('users').doc(resellerId);
  const txref = uref.collection('wallet_tx').doc(txId);
  await db.runTransaction(async tx => {
    const snap = await tx.get(txref);
    if (!snap.exists || snap.data().status !== 'pending') throw new Error('Permintaan ini sudah diproses sebelumnya');
    tx.update(uref, { wallet_held: FieldValue.increment(-amount) }); // wallet_balance TIDAK disentuh — dana cuma dilepas dari status ditahan
    tx.update(txref, { status: 'rejected', processed_note: reason, processed_at: FieldValue.serverTimestamp() });
  });
}