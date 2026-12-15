import type { Division, District } from "./types";

/** 8 divisions of Bangladesh with English and Bangla labels. */
export const divisions: Division[] = [
  { id: "dhaka", name: "Dhaka", nameBn: "ঢাকা" },
  { id: "chattogram", name: "Chattogram", nameBn: "চট্টগ্রাম" },
  { id: "rajshahi", name: "Rajshahi", nameBn: "রাজশাহী" },
  { id: "khulna", name: "Khulna", nameBn: "খুলনা" },
  { id: "barishal", name: "Barishal", nameBn: "বরিশাল" },
  { id: "sylhet", name: "Sylhet", nameBn: "সিলেট" },
  { id: "rangpur", name: "Rangpur", nameBn: "রংপুর" },
  { id: "mymensingh", name: "Mymensingh", nameBn: "ময়মনসিংহ" },
];

const d = (divisionId: string, list: [string, string][]): District[] =>
  list.map(([name, nameBn]) => ({ id: name.toLowerCase().replace(/[^a-z]/g, ""), name, nameBn, divisionId }));

/** All 64 districts. Single dataset — every form/filter reads from here. */
export const districts: District[] = [
  ...d("dhaka", [["Dhaka", "ঢাকা"], ["Faridpur", "ফরিদপুর"], ["Gazipur", "গাজীপুর"], ["Gopalganj", "গোপালগঞ্জ"], ["Kishoreganj", "কিশোরগঞ্জ"], ["Madaripur", "মাদারীপুর"], ["Manikganj", "মানিকগঞ্জ"], ["Munshiganj", "মুন্সিগঞ্জ"], ["Narayanganj", "নারায়ণগঞ্জ"], ["Narsingdi", "নরসিংদী"], ["Rajbari", "রাজবাড়ী"], ["Shariatpur", "শরীয়তপুর"], ["Tangail", "টাঙ্গাইল"]]),
  ...d("chattogram", [["Bandarban", "বান্দরবান"], ["Brahmanbaria", "ব্রাহ্মণবাড়িয়া"], ["Chandpur", "চাঁদপুর"], ["Chattogram", "চট্টগ্রাম"], ["Cox's Bazar", "কক্সবাজার"], ["Cumilla", "কুমিল্লা"], ["Feni", "ফেনী"], ["Khagrachhari", "খাগড়াছড়ি"], ["Lakshmipur", "লক্ষ্মীপুর"], ["Noakhali", "নোয়াখালী"], ["Rangamati", "রাঙ্গামাটি"]]),
  ...d("rajshahi", [["Bogura", "বগুড়া"], ["Joypurhat", "জয়পুরহাট"], ["Naogaon", "নওগাঁ"], ["Natore", "নাটোর"], ["Chapainawabganj", "চাঁপাইনবাবগঞ্জ"], ["Pabna", "পাবনা"], ["Rajshahi", "রাজশাহী"], ["Sirajganj", "সিরাজগঞ্জ"]]),
  ...d("khulna", [["Bagerhat", "বাগেরহাট"], ["Chuadanga", "চুয়াডাঙ্গা"], ["Jashore", "যশোর"], ["Jhenaidah", "ঝিনাইদহ"], ["Khulna", "খুলনা"], ["Kushtia", "কুষ্টিয়া"], ["Magura", "মাগুরা"], ["Meherpur", "মেহেরপুর"], ["Narail", "নড়াইল"], ["Satkhira", "সাতক্ষীরা"]]),
  ...d("barishal", [["Barguna", "বরগুনা"], ["Barishal", "বরিশাল"], ["Bhola", "ভোলা"], ["Jhalokati", "ঝালকাঠি"], ["Patuakhali", "পটুয়াখালী"], ["Pirojpur", "পিরোজপুর"]]),
  ...d("sylhet", [["Habiganj", "হবিগঞ্জ"], ["Moulvibazar", "মৌলভীবাজার"], ["Sunamganj", "সুনামগঞ্জ"], ["Sylhet", "সিলেট"]]),
  ...d("rangpur", [["Dinajpur", "দিনাজপুর"], ["Gaibandha", "গাইবান্ধা"], ["Kurigram", "কুড়িগ্রাম"], ["Lalmonirhat", "লালমনিরহাট"], ["Nilphamari", "নীলফামারী"], ["Panchagarh", "পঞ্চগড়"], ["Rangpur", "রংপুর"], ["Thakurgaon", "ঠাকুরগাঁও"]]),
  ...d("mymensingh", [["Jamalpur", "জামালপুর"], ["Mymensingh", "ময়মনসিংহ"], ["Netrokona", "নেত্রকোণা"], ["Sherpur", "শেরপুর"]]),
];

/** Sample upazilas — the full upazila dataset (~495) plugs in here with the same shape. */
export const upazilas: { id: string; name: string; nameBn: string; districtId: string }[] = [
  { id: "savar", name: "Savar", nameBn: "সাভার", districtId: "dhaka" },
  { id: "dhamrai", name: "Dhamrai", nameBn: "ধামরাই", districtId: "dhaka" },
  { id: "keraniganj", name: "Keraniganj", nameBn: "কেরানীগঞ্জ", districtId: "dhaka" },
  { id: "sitakunda", name: "Sitakunda", nameBn: "সীতাকুণ্ড", districtId: "chattogram" },
  { id: "hathazari", name: "Hathazari", nameBn: "হাটহাজারী", districtId: "chattogram" },
  { id: "paba", name: "Paba", nameBn: "পবা", districtId: "rajshahi" },
  { id: "godagari", name: "Godagari", nameBn: "গোদাগাড়ী", districtId: "rajshahi" },
  { id: "dumuria", name: "Dumuria", nameBn: "ডুমুরিয়া", districtId: "khulna" },
  { id: "companiganj", name: "Companiganj", nameBn: "কোম্পানীগঞ্জ", districtId: "sylhet" },
  { id: "sreemangal", name: "Sreemangal", nameBn: "শ্রীমঙ্গল", districtId: "moulvibazar" },
];

export const districtById = (id: string) => districts.find((x) => x.id === id);
export const divisionById = (id: string) => divisions.find((x) => x.id === id);
export const districtsOf = (divisionId: string) => districts.filter((x) => x.divisionId === divisionId);
export const placeLabel = (districtId: string) => {
  const dist = districtById(districtId);
  const div = dist ? divisionById(dist.divisionId) : undefined;
  return dist && div ? `${dist.name}, ${div.name}` : "Bangladesh";
};
