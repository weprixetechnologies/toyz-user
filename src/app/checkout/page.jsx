'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { ShieldCheck, MapPin, CreditCard, Truck, AlertTriangle, Plus, Lock, CheckCircle2, Banknote, Zap, Wallet, Info, X, PhoneCall, Check } from 'lucide-react';
import AvailableOffers from '../../components/AvailableOffers';


import LoginModal from '../../components/LoginModal';

function CheckoutContent() {
  const searchParams = useSearchParams();
  const isBuyNow = searchParams.get('buyNow') === 'true';
  const router = useRouter();
  const { user, loading: authLoading, isReseller } = useAuth();
  const { cart, clearCart } = useCart();
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showPayInAdvanceModal, setShowPayInAdvanceModal] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      setShowLoginModal(true);
    } else {
      setShowLoginModal(false);
    }
  }, [user, authLoading]);
  const [buyNowItem, setBuyNowItem] = useState(null);

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [newAddr, setNewAddr] = useState({ line1: '', city: '', state: '', pin_code: '', phone: '' });

  const [paymentMethods, setPaymentMethods] = useState([]);
  const [selectedMethod, setSelectedMethod] = useState(isReseller ? 'pay_in_advance' : 'cod');

  useEffect(() => {
    if (isReseller) {
      setSelectedMethod('pay_in_advance');
      setPaymentMethods([
        {
          key_name: 'pay_in_advance',
          display_name: 'Pay In Advance',
          type: 'pay_in_advance',
          is_active: true
        }
      ]);
    }
  }, [isReseller]);

  const [shippingOptions, setShippingOptions] = useState([]);
  const [selectedShipping, setSelectedShipping] = useState(null);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [evaluation, setEvaluation] = useState(null);
  const [selectedOfferIds, setSelectedOfferIds] = useState([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    async function loadCheckoutData() {
      setLoading(true);

      if (isBuyNow) {
        const productId = searchParams.get('productId');
        const variantId = searchParams.get('variantId');
        const qty = parseInt(searchParams.get('qty')) || 1;
        const res = await api.get(`/products/${productId}`);
        if (res.success && res.data) {
           const p = res.data.product || res.data;
           const variants = res.data.variants || [];
           let item = { product_id: p.id, qty, name: p.name, price: p.reseller_price ?? p.sale_price ?? p.base_price, sku: p.sku };
           if (variantId) {
             const v = variants.find(x => x.id.toString() === variantId);
             if (v) {
               item.variant_id = v.id;
               item.price = v.resolved_price ?? v.sale_price ?? v.price;
               item.original_price = v.original_price ?? v.price;
               item.sku = v.sku;
               item.variant_label = v.attributes ? v.attributes.map(a => a.value).join(', ') : '';
             }
           }
           setBuyNowItem(item);
        }
      }
      const [addrRes, payRes] = await Promise.all([
        api.get('/users/addresses'),
        api.get('/payments/methods')
      ]);

      if (addrRes.success) {
        const list = addrRes.data?.addresses || addrRes.data || [];
        setAddresses(list);
        if (list.length > 0) {
          setSelectedAddressId((prev) =>
            prev && list.some((a) => a.id?.toString() === prev) ? prev : list[0].id.toString()
          );
          setShowNewAddress(false);
        } else {
          setSelectedAddressId('');
          setShowNewAddress(true);
        }
      }

      if (payRes.success) {
        let methods = payRes.data?.methods || payRes.data || [];
        if (isReseller) {
          methods = [
            {
              key_name: 'pay_in_advance',
              display_name: 'Pay In Advance',
              type: 'pay_in_advance',
              is_active: true
            }
          ];
          setSelectedMethod('pay_in_advance');
        } else if (methods.length > 0) {
          setSelectedMethod(methods[0].key_name || methods[0].code || 'cod');
        }
        setPaymentMethods(methods);
      }

      setLoading(false);
    }
    try {
      const saved = JSON.parse(localStorage.getItem('selected_offer_ids') || '[]');
      setSelectedOfferIds(Array.isArray(saved) ? saved.map(String) : []);
      const savedCoupon = localStorage.getItem('applied_coupon_code') || '';
      if (savedCoupon) {
        setCouponCode(savedCoupon);
        setAppliedCoupon(savedCoupon);
      }
    } catch (e) {
      setSelectedOfferIds([]);
    }
    loadCheckoutData();
  }, [user?.id, isBuyNow, isReseller]);

  const handleCreateAddress = async (e) => {
    e.preventDefault();
    const res = await api.post('/users/addresses', newAddr);
    if (res.success && res.data) {
      const createdId = (res.data.address_id || res.data.id).toString();
      const updated = await api.get('/users/addresses');
      if (updated.success) setAddresses(updated.data?.addresses || updated.data || []);
      setSelectedAddressId(createdId);
      setShowNewAddress(false);
    } else {
      alert(res.message || 'Failed to add address');
    }
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (!user) { setShowLoginModal(true); return; }
    setErrorMessage('');
    
    if (showNewAddress) {
      setErrorMessage('Please save and select your new address first.');
      return;
    }
    
    if (!selectedAddressId) {
      setErrorMessage('Please select a shipping address.');
      return;
    }

    setSubmitting(true);

    const isPayInAdvance = isReseller || selectedMethod === 'pay_in_advance';

    const payload = {
      shipping_address_id: selectedAddressId,
      payment_method: isPayInAdvance ? 'pay_in_advance' : selectedMethod,
      shipping_option_id: selectedShipping?.id,
      notes: '',
      is_buy_now: isBuyNow,
      buy_now_item: buyNowItem,
      coupon_code: appliedCoupon,
      selected_offer_ids: isReseller ? [] : selectedOfferIds
    };

    const res = await api.post('/orders', payload);
    if (res.success && res.data) {
      const orderId = res.data.order?.id || res.data.id;

      // For Resellers (Pay in Advance) or COD: Order placed with no online gateway redirect
      if (isPayInAdvance || selectedMethod === 'cod') {
        await clearCart();
        router.push(`/checkout/success?orderId=${orderId}`);
        return;
      }

      // Online Gateway Flow (PhonePe, etc.)
      const initRes = await api.post('/payments/initiate', {
        order_id: orderId,
        gateway_key: selectedMethod
      });

      if (initRes.success && (initRes.data?.redirect_url || initRes.data?.checkout_url)) {
        await clearCart();
        const targetUrl = initRes.data.redirect_url || initRes.data.checkout_url;
        window.location.href = targetUrl;
        return;
      } else {
        setErrorMessage(initRes.message || 'Payment initiation failed. Your cart has been preserved. You may retry or select another payment option.');
        setSubmitting(false);
        return;
      }
    } else {
      setErrorMessage(res.message || 'Failed to place order. Please try again.');
      setSubmitting(false);
    }
  };

  const items = isBuyNow && buyNowItem ? [buyNowItem] : (cart?.items || []);
  const rawSubtotal = isBuyNow && buyNowItem 
    ? (parseFloat(buyNowItem.price || 0) * (buyNowItem.qty || 1))
    : (cart?.summary?.subtotal || items.reduce((sum, i) => sum + (parseFloat(i.price || i.unit_price || 0) * (i.qty || 1)), 0));

  useEffect(() => {
    async function evaluate() {
      if (rawSubtotal <= 0) return;
      const res = await api.post('/offers/validate', {
        subtotal: rawSubtotal,
        coupon_code: isReseller ? '' : appliedCoupon,
        selected_offer_ids: isReseller ? [] : selectedOfferIds
      });
      if (res.success) {
        setEvaluation(res.data);
      }
    }
    evaluate();
  }, [rawSubtotal, appliedCoupon, selectedOfferIds, isReseller]);

  const finalSubtotal = evaluation ? evaluation.final_subtotal : rawSubtotal;
  const selectedAddress = addresses.find(item => item.id?.toString() === selectedAddressId);
  const draftPinCode = showNewAddress ? String(newAddr.pin_code || '').trim() : '';
  const savedPinCode = selectedAddress?.pin_code ? String(selectedAddress.pin_code).trim() : '';
  const activePinCode = /^\d{6}$/.test(draftPinCode) ? draftPinCode : savedPinCode;

  useEffect(() => {
    const controller = new AbortController();
    const params = {
      subtotal: finalSubtotal || 0
    };
    if (activePinCode) {
      params.pin_code = activePinCode;
    }

    api.get('/cart/shipping-options', params, { signal: controller.signal }).then((res) => {
      if (controller.signal.aborted) return;
      if (res.success) {
        const options = res.data?.options || res.data || [];
        setShippingOptions(options);
        setSelectedShipping(options[0] || null);
      }
    }).catch(() => {});

    return () => controller.abort();
  }, [activePinCode, finalSubtotal, isReseller]);

  const toggleOffer = (id) => {
    if (isReseller) return;
    setSelectedOfferIds((current) => {
      const next = current.includes(id) ? current.filter((value) => value !== id) : [...current, id];
      localStorage.setItem('selected_offer_ids', JSON.stringify(next));
      return next;
    });
  };

  const shippingCost = selectedShipping ? parseFloat(selectedShipping.cost || 0) : 0;
  const shippingText = selectedShipping
    ? (shippingCost > 0 ? `₹${shippingCost.toLocaleString('en-IN')}` : '₹0 (Free)')
    : (activePinCode ? 'Calculating...' : 'Enter address to calculate');
  const grandTotal = finalSubtotal + shippingCost;

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="animate-spin w-8 h-8 border-4 border-sky-600 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-sm text-gray-500">Preparing secure checkout...</p>
      </div>
    );
  }

  // Graceful Checkout Blocked State
  if (!isReseller && paymentMethods.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center bg-white p-8 rounded-2xl border border-red-200 shadow-md space-y-4">
        <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
          <AlertTriangle size={24} />
        </div>
        <h2 className="text-2xl font-bold text-gray-900">Checkout Temporarily Disabled</h2>
        <p className="text-sm text-gray-600">
          No active payment methods are currently available. Please contact store support or try again later.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <h1 className="text-3xl font-black text-gray-900">Secure Order Checkout</h1>

      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-sm font-semibold rounded-xl">
          {errorMessage}
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* Section 1: Shipping Address */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200 space-y-4">
            <h3 className="font-bold text-gray-900 text-lg flex items-center gap-2">
              <MapPin className="text-sky-600" size={20} /> Shipping Address
            </h3>

            {addresses.length > 0 && !showNewAddress && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {addresses.map((a) => (
                  <label
                    key={a.id}
                    className={`p-4 rounded-xl border cursor-pointer block space-y-1 transition ${
                      selectedAddressId === a.id.toString() ? 'border-sky-600 bg-sky-50/50' : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      value={a.id}
                      checked={selectedAddressId === a.id.toString()}
                      onChange={(e) => setSelectedAddressId(e.target.value)}
                      className="sr-only"
                    />
                    <div className="font-bold text-sm text-gray-900">{a.name || user?.name}</div>
                    <div className="text-xs text-gray-600">{a.line1}, {a.city}, {a.state} - {a.pin_code}</div>
                    <div className="text-xs text-gray-500">Phone: {a.phone}</div>
                  </label>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowNewAddress(!showNewAddress)}
              className="text-xs font-bold text-sky-600 hover:underline flex items-center gap-1"
            >
              <Plus size={14} /> {showNewAddress ? 'Select Saved Address' : 'Add New Address'}
            </button>

            {showNewAddress && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <input
                  type="text"
                  placeholder="Address Line 1"
                  value={newAddr.line1}
                  onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })}
                  className="sm:col-span-2 p-2.5 border border-gray-300 rounded-lg text-xs"
                />
                <input
                  type="text"
                  placeholder="City"
                  value={newAddr.city}
                  onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                  className="p-2.5 border border-gray-300 rounded-lg text-xs"
                />
                <input
                  type="text"
                  placeholder="State"
                  value={newAddr.state}
                  onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })}
                  className="p-2.5 border border-gray-300 rounded-lg text-xs"
                />
                <input
                  type="text"
                  placeholder="Pincode"
                  value={newAddr.pin_code}
                  onChange={(e) => setNewAddr({ ...newAddr, pin_code: e.target.value })}
                  className="p-2.5 border border-gray-300 rounded-lg text-xs"
                />
                <input
                  type="text"
                  placeholder="Phone"
                  value={newAddr.phone}
                  onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })}
                  className="p-2.5 border border-gray-300 rounded-lg text-xs"
                />
                <button
                  type="button"
                  onClick={handleCreateAddress}
                  className="sm:col-span-2 mt-2 bg-sky-100 text-sky-700 hover:bg-sky-200 font-bold py-2 rounded-lg text-xs transition"
                >
                  Save Address & Select
                </button>
              </div>
            )}
          </div>

          {/* Section 2: Payment Method */}
          <div className="bg-white p-6 sm:p-7 rounded-2xl border border-gray-200 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-4">
              <div>
                <h3 className="font-black text-gray-900 text-lg flex items-center gap-2">
                  <CreditCard className="text-sky-600" size={20} /> Select Payment Option
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">All transactions are encrypted and 100% secure</p>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-3 py-1 rounded-full w-fit">
                <ShieldCheck size={14} className="text-emerald-600" />
                <span>256-bit Bank Grade Security</span>
              </div>
            </div>

            {isReseller ? (
              <div className="space-y-4">
                <div className="p-5 sm:p-6 rounded-2xl border-2 border-indigo-600 bg-indigo-50/40 shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 right-0 bg-indigo-600 text-white text-[10px] font-black tracking-wider uppercase px-4 py-1 rounded-bl-xl shadow-xs">
                    B2B Reseller Flow
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="mt-1 w-5 h-5 rounded-full border-2 border-indigo-600 bg-indigo-600 flex items-center justify-center shrink-0">
                      <div className="w-2 h-2 rounded-full bg-white" />
                    </div>

                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-base sm:text-lg font-black text-gray-900 tracking-tight">
                          PAY IN ADVANCE
                        </h4>
                        <span className="bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                          No Online Payment Due Now
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-gray-600 leading-relaxed max-w-2xl">
                        Order will be placed immediately under <strong>Pending Approval</strong>. Post authority approval, our store team will contact you directly with order details and coordinate payment (outside the website, with multiple split payments supported). Products will be dispatched upon payment.
                      </p>

                      <div className="pt-2 flex flex-wrap items-center gap-2 sm:gap-3">
                        <button
                          type="button"
                          onClick={() => setShowPayInAdvanceModal(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                        >
                          <Info size={14} />
                          <span>KNOW MORE (How It Works)</span>
                        </button>

                        <span className="text-[11px] text-indigo-700 bg-indigo-100/70 border border-indigo-200 px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1">
                          <CheckCircle2 size={13} className="text-indigo-600" /> Multiple Split Payments Accepted
                        </span>
                        <span className="text-[11px] text-indigo-700 bg-indigo-100/70 border border-indigo-200 px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1">
                          <PhoneCall size={13} className="text-indigo-600" /> Store Contacts You Post-Approval
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {paymentMethods.map((m) => {
                  const key = m.key_name || m.code || 'cod';
                  const isSelected = selectedMethod === key;
                  const isPhonePe = key.toLowerCase().includes('phonepe');
                  const isCod = key.toLowerCase() === 'cod';
                  const isRazorpay = key.toLowerCase().includes('razorpay');

                  return (
                    <label
                      key={key}
                      onClick={() => setSelectedMethod(key)}
                      className={`relative flex flex-col p-4 sm:p-5 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/30 shadow-md ring-2 ring-indigo-500/10'
                          : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50/50 bg-white'
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment"
                        value={key}
                        checked={isSelected}
                        onChange={(e) => setSelectedMethod(e.target.value)}
                        className="sr-only"
                      />

                      {/* Top Row: Radio, Title, Badges */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5">
                          {/* Custom Radio Button */}
                          <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                            isSelected ? 'border-indigo-600 bg-indigo-600' : 'border-gray-300 bg-white'
                          }`}>
                            {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                          </div>

                          {/* Title & Description */}
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-black text-gray-900 text-sm sm:text-base">
                                {isPhonePe
                                  ? 'PhonePe (UPI, Cards, NetBanking, Wallets)'
                                  : isCod
                                  ? 'Cash on Delivery (COD)'
                                  : isRazorpay
                                  ? 'Cards, NetBanking, UPI (Razorpay)'
                                  : (m.display_name || key.toUpperCase())}
                              </span>
                              {isPhonePe && (
                                <span className="bg-purple-100 text-[#5f259f] font-black text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider">
                                  Recommended
                                </span>
                              )}
                              {isCod && (
                                <span className="bg-emerald-100 text-emerald-800 font-bold text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider">
                                  Pay at Doorstep
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                              {isPhonePe
                                ? 'Pay securely with PhonePe, Google Pay, Paytm, BHIM UPI, Debit/Credit Card or Net Banking.'
                                : isCod
                                ? 'Pay via cash or UPI to delivery agent when your order arrives.'
                                : 'Instant checkout via all major debit/credit cards, UPI and Net Banking.'}
                            </p>
                          </div>
                        </div>

                        {/* Right Visual Icon */}
                        <div className="shrink-0 items-center gap-1.5 hidden sm:flex">
                          {isPhonePe && (
                            <div className="w-10 h-10 rounded-xl bg-purple-50 text-[#5f259f] flex items-center justify-center font-black text-base border border-purple-100 shadow-sm">
                              <Zap size={20} className="fill-purple-600 text-purple-600" />
                            </div>
                          )}
                          {isCod && (
                            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-black text-base border border-emerald-100 shadow-sm">
                              <Banknote size={22} className="text-emerald-600" />
                            </div>
                          )}
                          {!isPhonePe && !isCod && (
                            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-black text-base border border-sky-100 shadow-sm">
                              <CreditCard size={20} className="text-sky-600" />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Active Expanded Badges */}
                      {isSelected && isPhonePe && (
                        <div className="mt-3.5 pt-3 border-t border-indigo-100/70 flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mr-1">Supported:</span>
                          <span className="px-2.5 py-1 bg-white border border-gray-200 text-slate-700 text-[10px] font-black rounded-lg shadow-xs">
                            GPay
                          </span>
                          <span className="px-2.5 py-1 bg-white border border-gray-200 text-purple-700 text-[10px] font-black rounded-lg shadow-xs">
                            PhonePe
                          </span>
                          <span className="px-2.5 py-1 bg-white border border-gray-200 text-sky-600 text-[10px] font-black rounded-lg shadow-xs">
                            Paytm
                          </span>
                          <span className="px-2.5 py-1 bg-white border border-gray-200 text-slate-700 text-[10px] font-black rounded-lg shadow-xs">
                            BHIM UPI
                          </span>
                          <span className="px-2.5 py-1 bg-white border border-gray-200 text-slate-700 text-[10px] font-black rounded-lg shadow-xs">
                            Debit & Credit Cards
                          </span>
                          <span className="px-2.5 py-1 bg-white border border-gray-200 text-slate-700 text-[10px] font-black rounded-lg shadow-xs">
                            Net Banking
                          </span>
                        </div>
                      )}

                      {isSelected && isCod && (
                        <div className="mt-3.5 pt-3 border-t border-emerald-100 flex items-center gap-2 text-xs text-emerald-800 font-medium">
                          <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                          <span>No advance payment needed. You can pay cash or scan delivery agent's UPI QR upon delivery.</span>
                        </div>
                      )}
                    </label>
                  );
                })}
              </div>
            )}

            {/* Reassuring Security Footer */}
            <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500">
              <div className="flex items-center gap-2">
                <Lock size={14} className="text-slate-400" />
                <span>End-to-end encrypted checkout</span>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="flex items-center gap-1 font-semibold text-slate-700">
                  <CheckCircle2 size={13} className="text-emerald-500" /> Instant Confirmation
                </span>
                <span className="flex items-center gap-1 font-semibold text-slate-700">
                  <CheckCircle2 size={13} className="text-emerald-500" /> RBI Compliant
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: Checkout Summary Sidebar */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 h-fit space-y-6">
          <h3 className="font-bold text-gray-900 text-lg border-b border-gray-100 pb-3">Final Order Calculation</h3>

          <div className="mb-4">
            <h4 className="font-bold text-xs text-gray-900 mb-2">Have a Coupon?</h4>
            <div className="flex gap-2">
                <input 
                  type="text" 
                  value={couponCode} 
                  onChange={(e) => setCouponCode(e.target.value)} 
                  disabled={isReseller}
                placeholder="Enter Code" 
                className="flex-1 p-2 border border-gray-300 rounded-lg text-xs"
              />
              <button 
                type="button" 
                onClick={() => setAppliedCoupon(couponCode)} 
                disabled={isReseller}
                className="bg-sky-600 hover:bg-sky-700 text-white px-4 rounded-lg text-xs font-bold disabled:bg-gray-300"
              >
                Apply
              </button>
            </div>
            {evaluation?.applied_coupon?.valid === false && (
              <p className="text-red-500 text-[10px] mt-1">{evaluation.applied_coupon.error}</p>
            )}
            {evaluation?.applied_coupon?.valid !== false && evaluation?.applied_coupon?.code && (
              <p className="text-green-600 text-[10px] mt-1">Coupon {evaluation.applied_coupon.code} applied!</p>
            )}
            {isReseller && <p className="text-gray-500 text-[10px] mt-1 font-bold uppercase">RETAILER: Extra offers and coupons are unavailable</p>}
          </div>

          <AvailableOffers
            offers={evaluation?.available_offers || []}
            selectedIds={selectedOfferIds}
            onToggle={toggleOffer}
            isRetailer={isReseller}
          />

          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Items Subtotal</span>
              <span>₹{rawSubtotal.toLocaleString('en-IN')}</span>
            </div>
            {evaluation?.offer_discount > 0 && (
              <div className="flex justify-between text-green-600 text-xs">
                <span>Offers Applied</span>
                <span>-₹{evaluation.offer_discount.toLocaleString('en-IN')}</span>
              </div>
            )}
            {evaluation?.coupon_discount > 0 && (
              <div className="flex justify-between text-green-600 text-xs">
                <span>Coupon Discount</span>
                <span>-₹{evaluation.coupon_discount.toLocaleString('en-IN')}</span>
              </div>
            )}
            <div className="flex justify-between text-gray-600">
              <span>
                Shipping Fee
                {selectedShipping?.source === 'pincode' && selectedShipping?.label && (
                  <span className="ml-1.5 text-[11px] font-medium text-emerald-700">
                    (Pincode {selectedShipping.label})
                  </span>
                )}
              </span>
              <span className={isReseller && shippingCost === 0 ? "text-orange-500 font-bold text-[10px] uppercase" : ""}>{shippingText}</span>
            </div>
            <div className="flex justify-between font-bold text-gray-900 text-lg pt-3 border-t border-gray-100">
              <span>Total Payable</span>
              <span className="text-sky-600">₹{grandTotal.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-slate-900 hover:bg-sky-600 text-white font-bold py-3.5 rounded-xl transition shadow-lg disabled:opacity-50"
          >
            {submitting ? 'Placing Order...' : isReseller ? 'Place Order (Pay In Advance)' : 'Confirm & Place Order'}
          </button>

          {isReseller && (
            <p className="text-[11px] text-indigo-700 bg-indigo-50 border border-indigo-200/60 p-2.5 rounded-xl text-center font-medium">
              Reseller checkout: No online payment will be charged today. Order is placed for approval.
            </p>
          )}

          <p className="text-xs text-gray-400 text-center flex items-center justify-center gap-1">
            <ShieldCheck size={14} /> 256-bit Encrypted Transaction
          </p>
        </div>
      </form>

      {/* Know More Modal for Pay In Advance */}
      {showPayInAdvanceModal && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-8">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-7 relative">
              <button
                type="button"
                onClick={() => setShowPayInAdvanceModal(false)}
                className="absolute top-5 right-5 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                aria-label="Close"
              >
                <X size={18} />
              </button>
              <span className="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 mb-2">
                Reseller Payment Workflow
              </span>
              <h3 className="text-xl sm:text-2xl font-black">
                How "Pay In Advance" Works
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-lg">
                Zero online payment required right now. Here is what happens from checkout to delivery:
              </p>
            </div>

            {/* Modal Body: The 5 Steps */}
            <div className="p-6 sm:p-7 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="relative pl-8 sm:pl-10 space-y-6 before:absolute before:left-3.5 sm:before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-indigo-200">
                
                {/* Step 1 */}
                <div className="relative">
                  <div className="absolute -left-8 sm:-left-10 top-0.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-indigo-600 text-white font-black text-xs sm:text-sm flex items-center justify-center shadow-md">
                    1
                  </div>
                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                    <h4 className="font-bold text-slate-900 text-sm sm:text-base">
                      Order Gets Placed (No Payment Yet)
                    </h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      You add items to your cart and confirm checkout. No card, UPI, or online payment is required right now. Your order is registered immediately.
                    </p>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="relative">
                  <div className="absolute -left-8 sm:-left-10 top-0.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-amber-500 text-white font-black text-xs sm:text-sm flex items-center justify-center shadow-md">
                    2
                  </div>
                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                    <h4 className="font-bold text-slate-900 text-sm sm:text-base">
                      Pending Approval
                    </h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      The order is set to <strong>Pending Approval</strong>. The administrative authority reviews line items, inventory availability, and wholesale pricing.
                    </p>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="relative">
                  <div className="absolute -left-8 sm:-left-10 top-0.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-sky-600 text-white font-black text-xs sm:text-sm flex items-center justify-center shadow-md">
                    3
                  </div>
                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                    <h4 className="font-bold text-slate-900 text-sm sm:text-base">
                      Post Approval: Store Contacts You for Payment & Confirmation
                    </h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Once approved by the authority, our store will contact you directly (via Phone, WhatsApp, or Email) with your final invoice, bank details, and order confirmation.
                    </p>
                  </div>
                </div>

                {/* Step 4 */}
                <div className="relative">
                  <div className="absolute -left-8 sm:-left-10 top-0.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-purple-600 text-white font-black text-xs sm:text-sm flex items-center justify-center shadow-md">
                    4
                  </div>
                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                    <h4 className="font-bold text-slate-900 text-sm sm:text-base">
                      Payment Outside the Website (Split Payments Supported)
                    </h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Payments are made outside the website (e.g. Bank Transfer, NEFT, RTGS, UPI). You can pay in multiple <strong>splits / installments</strong>. The admin updates each split payment directly into your order details with remarks and proof.
                    </p>
                  </div>
                </div>

                {/* Step 5 */}
                <div className="relative">
                  <div className="absolute -left-8 sm:-left-10 top-0.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-600 text-white font-black text-xs sm:text-sm flex items-center justify-center shadow-md">
                    5
                  </div>
                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                    <h4 className="font-bold text-slate-900 text-sm sm:text-base">
                      Products Are Dispatched
                    </h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      As payments are received and confirmed, our warehouse packages and dispatches your products. You can track all courier shipments live from your dashboard.
                    </p>
                  </div>
                </div>

              </div>

              <div className="bg-indigo-50 border border-indigo-200/80 rounded-2xl p-4 text-xs text-indigo-900">
                <p className="font-bold flex items-center gap-1.5 mb-1">
                  <ShieldCheck size={16} className="text-indigo-600" />
                  Full Order & Payment Tracking
                </p>
                <p className="text-indigo-800 leading-relaxed">
                  Total Order Value, Total Paid, Remaining Pending Balance, Dates, and Store Remarks are continuously updated in your Order Detail page for complete transparency.
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowPayInAdvanceModal(false)}
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-6 py-2.5 rounded-xl transition cursor-pointer"
              >
                I Understand & Proceed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Secure Checkout Processing Modal */}
      {submitting && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl text-center border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="relative w-20 h-20 mx-auto mb-5 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-sky-500/20 border-t-sky-600 animate-spin" />
              <div className="w-14 h-14 bg-sky-50 rounded-full flex items-center justify-center text-sky-600 shadow-inner">
                <Lock size={28} className="animate-pulse" />
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black tracking-wide uppercase bg-sky-50 text-sky-700 mb-3">
              <span className="w-2 h-2 rounded-full bg-sky-500 animate-ping" />
              Secure Checkout
            </span>

            <h3 className="text-xl sm:text-2xl font-black text-slate-900 mb-2">
              Processing Your Order...
            </h3>

            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed max-w-xs mx-auto mb-6">
              Please wait while we encrypt and record your order. Do not refresh or press back.
            </p>

            <div className="bg-slate-50 rounded-2xl p-4 text-left space-y-2.5 border border-slate-100">
              <div className="flex items-center gap-2.5 text-xs text-slate-700 font-semibold">
                <div className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-[10px] font-black">✓</div>
                <span>Reserving items & verifying inventory</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-slate-700 font-semibold">
                <div className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-[10px] font-black">✓</div>
                <span>Securing 256-bit SSL encrypted channel</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-sky-700 font-bold">
                <div className="w-4 h-4 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-sky-600 animate-ping" />
                </div>
                <span>{isReseller ? 'Registering Pay in Advance order...' : 'Connecting to payment gateway...'}</span>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-slate-400 font-medium">
              <ShieldCheck size={14} className="text-emerald-500" />
              <span>100% Safe & Encrypted Checkout</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="p-20 text-center font-bold text-gray-500">Loading Checkout...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
