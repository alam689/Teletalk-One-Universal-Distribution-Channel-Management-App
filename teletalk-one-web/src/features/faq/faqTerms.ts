import type { Lang } from '../../i18n/format'

/**
 * The words these apps use, explained for a retailer who has not met them.
 *
 * The same file sits in the portal and the retailer app; change both together.
 * It is data rather than locale keys because the portal bundles all of
 * `bn.json` into first load, and nobody needs sixty definitions to sign in.
 *
 * TBPS, CBS, EVC and e-SAF have no full form here on purpose: Teletalk's own
 * documents never give one, and a guess would read as official.
 */
type Text = Record<Lang, string>

export interface FaqTerm {
  id: string
  term: Text
  meaning: Text
}

export interface FaqGroup {
  id: string
  title: Text
  terms: FaqTerm[]
}

export const FAQ: FaqGroup[] = [
  {
    id: 'sim',
    title: { bn: 'সিম ও গ্রাহক', en: 'SIM and customer' },
    terms: [
      {
        id: 'simActivation',
        term: { bn: 'সিম অ্যাক্টিভেশন', en: 'SIM activation' },
        meaning: {
          bn: 'নতুন সিম বিক্রি করে গ্রাহকের নামে চালু করা।',
          en: "Selling a new SIM and switching it on in the customer's name.",
        },
      },
      {
        id: 'simReplacement',
        term: { bn: 'সিম রিপ্লেসমেন্ট', en: 'SIM replacement' },
        meaning: {
          bn: 'সিম হারিয়ে বা নষ্ট হয়ে গেলে একই নম্বরে নতুন সিম দেওয়া।',
          en: 'A new SIM for the same number when the old one is lost or damaged.',
        },
      },
      {
        id: 'ownership',
        term: { bn: 'ওনারশিপ পরিবর্তন', en: 'Ownership change' },
        meaning: {
          bn: 'একজনের নাম থেকে আরেকজনের নামে নম্বর হস্তান্তর করা।',
          en: "Moving a number from one person's name to another's.",
        },
      },
      {
        id: 'planMigration',
        term: { bn: 'প্ল্যান মাইগ্রেশন', en: 'Plan migration' },
        meaning: {
          bn: 'গ্রাহকের কল বা ডেটা প্ল্যান বদলে অন্য প্ল্যানে নেওয়া।',
          en: 'Changing a customer from one call or data plan to another.',
        },
      },
      {
        id: 'choiceNumber',
        term: { bn: 'পছন্দের নম্বর', en: 'Choice number' },
        meaning: {
          bn: 'গ্রাহকের নিজের বেছে নেওয়া নম্বর। এর তিনটি ধরন: প্ল্যাটিনাম, গোল্ড ও সিলভার।',
          en: 'A number the customer picks. Graded Platinum, Gold or Silver.',
        },
      },
      {
        id: 'mnp',
        term: { bn: 'এমএনপি', en: 'MNP' },
        meaning: {
          bn: 'মোবাইল নম্বর পোর্টেবিলিটি: নম্বর একই রেখে অপারেটর বদলানো।',
          en: 'Mobile Number Portability: changing operator while keeping the same number.',
        },
      },
      {
        id: 'portIn',
        term: { bn: 'পোর্ট ইন', en: 'Port in' },
        meaning: {
          bn: 'অন্য অপারেটরের গ্রাহক নিজের নম্বর নিয়ে টেলিটকে আসেন।',
          en: 'A customer of another operator joins Teletalk with their own number.',
        },
      },
      {
        id: 'portOut',
        term: { bn: 'পোর্ট আউট', en: 'Port out' },
        meaning: {
          bn: 'টেলিটকের গ্রাহক নিজের নম্বর নিয়ে অন্য অপারেটরে যান।',
          en: 'A Teletalk customer moves to another operator with their number.',
        },
      },
      {
        id: 'msisdn',
        term: { bn: 'এমএসআইএসডিএন', en: 'MSISDN' },
        meaning: {
          bn: 'দেশের কোডসহ পুরো মোবাইল নম্বর, যেমন 88015XXXXXXXX।',
          en: 'The full mobile number with the country code, such as 88015XXXXXXXX.',
        },
      },
      {
        id: 'iccid',
        term: { bn: 'আইসিসিআইডি', en: 'ICCID' },
        meaning: {
          bn: 'সিম কার্ডের গায়ে ছাপা লম্বা সিরিয়াল নম্বর।',
          en: 'The long serial number printed on a SIM card.',
        },
      },
      {
        id: 'nid',
        term: { bn: 'এনআইডি', en: 'NID' },
        meaning: {
          bn: 'জাতীয় পরিচয়পত্র।',
          en: 'National ID card.',
        },
      },
      {
        id: 'ec',
        term: { bn: 'ইসি', en: 'EC' },
        meaning: {
          bn: 'নির্বাচন কমিশন। এনআইডি সঠিক কি না, তা তাদের তথ্য থেকে যাচাই হয়।',
          en: 'Election Commission. Its records confirm that an NID is genuine.',
        },
      },
      {
        id: 'kyc',
        term: { bn: 'কেওয়াইসি', en: 'KYC' },
        meaning: {
          bn: 'সেবা দেওয়ার আগে গ্রাহকের পরিচয় নিশ্চিত করা (Know Your Customer)।',
          en: 'Know Your Customer: confirming who the customer is before a service is given.',
        },
      },
      {
        id: 'esaf',
        term: { bn: 'ই-স্যাফ', en: 'e-SAF' },
        meaning: {
          bn: 'সিম বিক্রির সময় গ্রাহকের তথ্য দিয়ে পূরণ করা ইলেকট্রনিক ফরম।',
          en: "The electronic form with the customer's details, filled in for a SIM sale.",
        },
      },
      {
        id: 'biometric',
        term: { bn: 'বায়োমেট্রিক যাচাই', en: 'Biometric verification' },
        meaning: {
          bn: 'গ্রাহকের আঙুলের ছাপ এনআইডির তথ্যের সঙ্গে মিলিয়ে দেখা।',
          en: "Matching the customer's fingerprint with their NID record.",
        },
      },
    ],
  },
  {
    id: 'systems',
    title: { bn: 'সিস্টেম', en: 'Systems' },
    terms: [
      {
        id: 'bvs',
        term: { bn: 'বিভিএস', en: 'BVS' },
        meaning: {
          bn: 'বায়োমেট্রিক ভেরিফিকেশন সিস্টেম: সিম অ্যাক্টিভেশন ও রিপ্লেসমেন্টে আঙুলের ছাপ যাচাই করে।',
          en: 'Biometric Verification System: checks fingerprints for SIM activation and replacement.',
        },
      },
      {
        id: 'dms',
        term: { bn: 'ডিএমএস', en: 'DMS' },
        meaning: {
          bn: 'ডিস্ট্রিবিউশন ম্যানেজমেন্ট সিস্টেম: স্টক এবং কোন রিটেইলার বিক্রি করতে পারবেন, তার হিসাব রাখে।',
          en: 'Distribution Management System: tracks stock and which retailers may sell.',
        },
      },
      {
        id: 'sts',
        term: { bn: 'এসটিএস', en: 'STS' },
        meaning: {
          bn: 'সিম ট্র্যাকিং সিস্টেম।',
          en: 'SIM Tracking System.',
        },
      },
      {
        id: 'cbs',
        term: { bn: 'সিবিএস', en: 'CBS' },
        meaning: {
          bn: 'মূল বিলিং সিস্টেম: নম্বর, গ্রাহকের অ্যাকাউন্ট ও ব্যালান্স রাখে।',
          en: 'The core billing system: holds numbers, customer accounts and balances.',
        },
      },
      {
        id: 'erp',
        term: { bn: 'ইআরপি', en: 'ERP' },
        meaning: {
          bn: 'কোম্পানির হিসাব ও ইনভয়েসের সিস্টেম।',
          en: "The company's finance and invoicing system.",
        },
      },
      {
        id: 'evc',
        term: { bn: 'ইভিসি', en: 'EVC' },
        meaning: {
          bn: 'ইলেকট্রনিক রিচার্জ সিস্টেম, যেখান থেকে রিটেইলার রিচার্জ বিক্রি করেন।',
          en: 'The electronic recharge system that retailers sell recharge from.',
        },
      },
      {
        id: 'crm',
        term: { bn: 'সিআরএম', en: 'CRM' },
        meaning: {
          bn: 'কাস্টমার রিলেশনশিপ ম্যানেজমেন্ট: গ্রাহকের তথ্য ও সেবা।',
          en: 'Customer Relationship Management: customer records and service.',
        },
      },
      {
        id: 'telepay',
        term: { bn: 'টেলিপে', en: 'Telepay' },
        meaning: {
          bn: 'টেলিচার্জ ও টিবিপিএস বিক্রির আলাদা অ্যাপ।',
          en: 'The separate app used for selling TeleCharge and TBPS.',
        },
      },
      {
        id: 'btrc',
        term: { bn: 'বিটিআরসি', en: 'BTRC' },
        meaning: {
          bn: 'সরকারি টেলিযোগাযোগ নিয়ন্ত্রক সংস্থা।',
          en: 'The government telecom regulator.',
        },
      },
    ],
  },
  {
    id: 'money',
    title: { bn: 'রিচার্জ ও টাকা', en: 'Recharge and money' },
    terms: [
      {
        id: 'telecharge',
        term: { bn: 'টেলিচার্জ', en: 'TeleCharge' },
        meaning: {
          bn: 'যে ইলেকট্রনিক ব্যালান্স থেকে রিটেইলার রিচার্জ বিক্রি করেন।',
          en: 'The electronic balance a retailer uses to sell recharge.',
        },
      },
      {
        id: 'flexiload',
        term: { bn: 'ফ্লেক্সিলোড', en: 'Flexiload' },
        meaning: {
          bn: 'যেকোনো পরিমাণ টাকার রিচার্জ।',
          en: 'Recharge of any amount.',
        },
      },
      {
        id: 'powerload',
        term: { bn: 'পাওয়ারলোড', en: 'Powerload' },
        meaning: {
          bn: 'নির্দিষ্ট দামের রিচার্জ প্যাক।',
          en: 'A recharge pack with a fixed price.',
        },
      },
      {
        id: 'scratchCard',
        term: { bn: 'স্ক্র্যাচকার্ড', en: 'Scratch card' },
        meaning: {
          bn: 'লুকানো কোডসহ ছাপা রিচার্জ কার্ড।',
          en: 'A printed recharge card with a hidden code.',
        },
      },
      {
        id: 'tbps',
        term: { bn: 'টিবিপিএস', en: 'TBPS' },
        meaning: {
          bn: 'টেলিপে দিয়ে বিক্রি হওয়া টেলিটকের একটি সেবা। এই অ্যাপে এটি দিয়ে গ্রাহকের পেমেন্ট নেওয়া হয়।',
          en: 'A Teletalk service sold through Telepay. In this app it is used to take a customer payment.',
        },
      },
      {
        id: 'wallet',
        term: { bn: 'ওয়ালেট', en: 'Wallet' },
        meaning: {
          bn: 'আপনার ব্যালান্স এবং তাতে টাকা আসা-যাওয়ার হিসাব।',
          en: 'Your balance, and the money that has moved in and out of it.',
        },
      },
      {
        id: 'commission',
        term: { bn: 'কমিশন', en: 'Commission' },
        meaning: {
          bn: 'বিক্রি থেকে পাওয়া আয়।',
          en: 'Money earned from sales.',
        },
      },
      {
        id: 'subsidy',
        term: { bn: 'ভর্তুকি', en: 'Subsidy' },
        meaning: {
          bn: 'প্রতি অ্যাক্টিভেশনে বা প্রতি মাসে দেওয়া বাড়তি সহায়তা।',
          en: 'Extra support paid per activation or per month.',
        },
      },
      {
        id: 'settlement',
        term: { bn: 'সেটেলমেন্ট', en: 'Settlement' },
        meaning: {
          bn: 'একটি সময়ের হিসাব চূড়ান্ত করা: কত বিক্রি, কত আয়, কত কাটা গেছে।',
          en: 'Closing a period: what was sold, earned and withheld.',
        },
      },
      {
        id: 'outstanding',
        term: { bn: 'বকেয়া', en: 'Outstanding' },
        meaning: {
          bn: 'যে টাকা এখনো পরিশোধ হয়নি।',
          en: 'Money that has not been paid yet.',
        },
      },
      {
        id: 'mfs',
        term: { bn: 'এমএফএস', en: 'MFS' },
        meaning: {
          bn: 'মোবাইল আর্থিক সেবা, যেমন বিকাশ বা নগদ।',
          en: 'Mobile financial services, such as bKash or Nagad.',
        },
      },
    ],
  },
  {
    id: 'stock',
    title: { bn: 'স্টক ও সরবরাহ', en: 'Stock and supply' },
    terms: [
      {
        id: 'requisition',
        term: { bn: 'রিকুইজিশন', en: 'Requisition' },
        meaning: {
          bn: 'স্টকের জন্য রিটেইলারের আবেদন।',
          en: "A retailer's request for stock.",
        },
      },
      {
        id: 'demand',
        term: { bn: 'চাহিদা', en: 'Demand' },
        meaning: {
          bn: 'সিম বা প্রোডাক্টের বড় আবেদন, যাতে সুপারিশ ও অনুমোদন লাগে।',
          en: 'A larger SIM or product request that needs recommendation and approval.',
        },
      },
      {
        id: 'lifting',
        term: { bn: 'লিফটিং', en: 'Lifting' },
        meaning: {
          bn: 'টেলিটক থেকে ডিলারের স্টক তোলা।',
          en: 'A dealer taking stock from Teletalk.',
        },
      },
      {
        id: 'depositSlip',
        term: { bn: 'জমা স্লিপ', en: 'Deposit slip' },
        meaning: {
          bn: 'স্টকের টাকা জমা দেওয়ার ব্যাংকের প্রমাণপত্র।',
          en: 'The bank proof that the stock was paid for.',
        },
      },
      {
        id: 'revenueAssurance',
        term: { bn: 'রেভিনিউ এসুরেন্স', en: 'Revenue assurance' },
        meaning: {
          bn: 'জমা দেওয়া টাকা ইনভয়েসের সঙ্গে মেলে কি না, তা যাচাই করা।',
          en: 'Checking that the deposit matches the invoice.',
        },
      },
      {
        id: 'challan',
        term: { bn: 'ডেলিভারি চালান', en: 'Delivery challan' },
        meaning: {
          bn: 'পণ্যের সঙ্গে যে কাগজ পাঠানো হয়।',
          en: 'The paper that travels with the goods.',
        },
      },
      {
        id: 'reconcile',
        term: { bn: 'স্টক মিলকরণ', en: 'Stock reconciliation' },
        meaning: {
          bn: 'হাতে গোনা স্টকের সঙ্গে হিসাবের স্টক মিলিয়ে দেখা।',
          en: 'Comparing the stock you count with the stock on record.',
        },
      },
      {
        id: 'inventory',
        term: { bn: 'কেন্দ্রীয় ও জোনাল ইনভেন্টরি', en: 'Central and zonal inventory' },
        meaning: {
          bn: 'প্রধান কার্যালয়ে রাখা স্টক এবং জোনে রাখা স্টক।',
          en: 'Stock held at head office, and stock held in a zone.',
        },
      },
    ],
  },
  {
    id: 'field',
    title: { bn: 'লোকজন ও মাঠের কাজ', en: 'People and field work' },
    terms: [
      {
        id: 'channel',
        term: { bn: 'ডিস্ট্রিবিউশন চ্যানেল', en: 'Distribution channel' },
        meaning: {
          bn: 'টেলিটক ও গ্রাহকের মাঝখানের সবাই: ডিলার, সাব-ডিলার, সেলস রিপ্রেজেন্টেটিভ ও রিটেইলার।',
          en: 'Everyone between Teletalk and the customer: dealers, sub-dealers, sales representatives and retailers.',
        },
      },
      {
        id: 'dealer',
        term: { bn: 'ডিলার ও সাব-ডিলার', en: 'Dealer and sub-dealer' },
        meaning: {
          bn: 'যেসব প্রতিষ্ঠান টেলিটক থেকে স্টক নিয়ে দোকানে পৌঁছে দেয়।',
          en: 'Businesses that take stock from Teletalk and pass it down to shops.',
        },
      },
      {
        id: 'retailer',
        term: { bn: 'রিটেইলার', en: 'Retailer' },
        meaning: {
          bn: 'যে দোকান গ্রাহকের কাছে বিক্রি করে।',
          en: 'The shop that sells to the customer.',
        },
      },
      {
        id: 'sr',
        term: { bn: 'এসআর', en: 'SR' },
        meaning: {
          bn: 'সেলস রিপ্রেজেন্টেটিভ: দোকানে গিয়ে পণ্য সরবরাহ করেন।',
          en: 'Sales representative: visits shops and supplies them.',
        },
      },
      {
        id: 'fieldOfficer',
        term: { bn: 'মাঠ কর্মকর্তা', en: 'Field officer' },
        meaning: {
          bn: 'টেলিটকের যে কর্মকর্তা একটি এলাকার দোকান দেখাশোনা করেন।',
          en: 'Teletalk staff who look after shops in an area.',
        },
      },
      {
        id: 'zonal',
        term: { bn: 'জোনাল ইনচার্জ', en: 'Zonal in-charge' },
        meaning: {
          bn: 'টেলিটকের যে কর্মকর্তা পুরো একটি জোনের দায়িত্বে থাকেন।',
          en: 'Teletalk staff responsible for a whole zone.',
        },
      },
      {
        id: 'csim',
        term: { bn: 'সিএসআইএম', en: 'CSIM' },
        meaning: {
          bn: 'কেন্দ্রীয় বিক্রয় ও ইনভেন্টরি টিম।',
          en: 'The central sales and inventory team.',
        },
      },
      {
        id: 'posCode',
        term: { bn: 'পস কোড', en: 'POS code' },
        meaning: {
          bn: 'দোকানের ৮ সংখ্যার আইডি, যা দিয়ে লগ ইন করতে হয়।',
          en: "The shop's 8-digit ID, used to sign in.",
        },
      },
      {
        id: 'posm',
        term: { bn: 'পিওএসএম', en: 'POSM' },
        meaning: {
          bn: 'দোকানে রাখা প্রচারসামগ্রী: পোস্টার, ব্যানার ও সাইনবোর্ড।',
          en: 'Point-of-sale material: posters, banners and signs in shops.',
        },
      },
      {
        id: 'geofence',
        term: { bn: 'জিও-ফেন্সিং', en: 'Geo-fencing' },
        meaning: {
          bn: 'ভিজিট সত্যিই দোকানে হয়েছে কি না, তা লোকেশন দিয়ে নিশ্চিত করা।',
          en: 'Using location to confirm that a visit happened at the shop.',
        },
      },
      {
        id: 'target',
        term: { bn: 'টার্গেট ও অর্জন', en: 'Target and achievement' },
        meaning: {
          bn: 'বিক্রির লক্ষ্য এবং তার কতটা পূরণ হয়েছে।',
          en: 'The sales goal, and how much of it has been reached.',
        },
      },
    ],
  },
  {
    id: 'app',
    title: { bn: 'অ্যাপ ব্যবহার', en: 'Using the app' },
    terms: [
      {
        id: 'otp',
        term: { bn: 'ওটিপি', en: 'OTP' },
        meaning: {
          bn: 'লগ ইনের সময় এসএমএসে আসা একবার ব্যবহারের পাসওয়ার্ড। কাউকে জানাবেন না।',
          en: 'One-time password sent by SMS when you sign in. Never share it.',
        },
      },
      {
        id: 'outbox',
        term: { bn: 'পাঠানো বাকি', en: 'Waiting to send' },
        meaning: {
          bn: 'ইন্টারনেট না আসা পর্যন্ত ডিভাইসে জমা থাকা লেনদেন।',
          en: 'Transactions saved on the device until the internet returns.',
        },
      },
      {
        id: 'sla',
        term: { bn: 'এসএলএ', en: 'SLA' },
        meaning: {
          bn: 'অভিযোগ সমাধানের প্রতিশ্রুত সময়সীমা।',
          en: 'The promised time for resolving a complaint.',
        },
      },
      {
        id: 'ussd',
        term: { bn: 'ইউএসএসডি কোড', en: 'USSD code' },
        meaning: {
          bn: 'ফোনে ডায়াল করার কোড, যেমন *111*398#।',
          en: 'A code dialled on the phone, such as *111*398#.',
        },
      },
    ],
  },
]

/** Matches either language, so "BVS" finds বিভিএস on a Bangla screen. */
export function searchFaq(query: string): FaqGroup[] {
  const q = query.trim().toLowerCase()
  if (!q) return FAQ
  return FAQ.map((group) => ({
    ...group,
    terms: group.terms.filter(({ term, meaning }) =>
      [term.bn, term.en, meaning.bn, meaning.en].some((text) => text.toLowerCase().includes(q)),
    ),
  })).filter((group) => group.terms.length > 0)
}
