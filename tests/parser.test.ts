import assert from "node:assert/strict";
import test from "node:test";
import { parseMessage } from "../src/features/whatsapp/parser";

const cases: Array<{
  message: string;
  intent: string;
  group?: string;
  district?: string;
  phone?: string;
  units?: number;
}> = [
  {
    message:
      "Urgent need AB- blood 2 pints at Grande Hospital Kathmandu contact 9841234567",
    intent: "CREATE_REQUEST",
    group: "AB-",
    district: "Kathmandu",
    phone: "+9779841234567",
    units: 2,
  },
  {
    message: "Grande hospital kathmandu ma AB- ragat chahiyo urgent 9841234567",
    intent: "CREATE_REQUEST",
    group: "AB-",
    district: "Kathmandu",
    phone: "+9779841234567",
  },
  {
    message: "O pos ragat chahiyo butwal hospital ma",
    intent: "CREATE_REQUEST",
    group: "O+",
    district: "Rupandehi",
  },
  {
    message:
      "O+ ragat chahiyo Lumbini Hospital Butwal urgent 2 pint 9841234567",
    intent: "CREATE_REQUEST",
    group: "O+",
    district: "Rupandehi",
    phone: "+9779841234567",
    units: 2,
  },
  {
    message: "B+ blood needed at Bir Hospital Kathmandu, 1 unit, 9801122334",
    intent: "CREATE_REQUEST",
    group: "B+",
    district: "Kathmandu",
    phone: "+9779801122334",
    units: 1,
  },
  {
    message:
      "A negative 3 units required at Manipal Teaching Hospital Pokhara 9856012345",
    intent: "CREATE_REQUEST",
    group: "A-",
    district: "Kaski",
    phone: "+9779856012345",
    units: 3,
  },
  {
    message: "ICU ma A+ ragat chahiyo turant 9812345678",
    intent: "CREATE_REQUEST",
    group: "A+",
    phone: "+9779812345678",
  },
  {
    message:
      "AB+ 1 unit needed at BP Koirala Institute of Health Sciences Dharan 9812233445",
    intent: "CREATE_REQUEST",
    group: "AB+",
    district: "Sunsari",
    phone: "+9779812233445",
  },
  {
    message: "AB negative 2 pints at Koshi Hospital Biratnagar 9812345678",
    intent: "CREATE_REQUEST",
    group: "AB-",
    district: "Morang",
    phone: "+9779812345678",
  },
  {
    message: "done",
    intent: "MARK_FULFILLED",
  },
  {
    message: "milisakyo, dhanyabad",
    intent: "MARK_FULFILLED",
  },
  {
    message: "found blood, thank you",
    intent: "MARK_FULFILLED",
  },
  {
    message: "Register donor O+ Butwal",
    intent: "REGISTER_DONOR",
    group: "O+",
    district: "Rupandehi",
  },
  {
    message: "Register donor A+ Kathmandu",
    intent: "REGISTER_DONOR",
    group: "A+",
    district: "Kathmandu",
  },
  {
    message: "status",
    intent: "STATUS_CHECK",
  },
  {
    message:
      "काठमाडौंमा ओ नेगेटिभ रगत चाहियो २ युनिट ९८४१२३४५६७",
    intent: "CREATE_REQUEST",
    group: "O-",
    district: "Kathmandu",
    phone: "+9779841234567",
    units: 2,
  },
];

for (const testCase of cases) {
  test(`parses: ${testCase.message}`, () => {
    const parsed = parseMessage(testCase.message);
    assert.equal(parsed.intent, testCase.intent);
    if (testCase.group !== undefined) {
      assert.equal(parsed.bloodGroup, testCase.group);
    }
    if (testCase.district !== undefined) {
      assert.equal(parsed.district, testCase.district);
    }
    if (testCase.phone !== undefined) {
      assert.equal(parsed.contactPhone, testCase.phone);
    }
    if (testCase.units !== undefined) {
      assert.equal(parsed.unitsNeeded, testCase.units);
    }
  });
}

test("does not crash on messy input", () => {
  const parsed = parseMessage("???");
  assert.equal(parsed.intent, "UNKNOWN");
  assert.equal(parsed.bloodGroup, null);
});

test("request words before the hospital name are dropped", () => {
  const parsed = parseMessage(
    "O+ ragat chahiyo Lumbini Hospital Butwal urgent 2 pint 9841234567",
  );
  assert.equal(parsed.hospitalName, "Lumbini Hospital");
});

test("a blood group word before the name is dropped", () => {
  const parsed = parseMessage("O pos ragat chahiyo butwal hospital ma");
  assert.equal(parsed.hospitalName, "Butwal Hospital");
});

test("a known hospital name still wins over the raw capture", () => {
  const parsed = parseMessage(
    "B+ blood needed at Bir Hospital Kathmandu, 1 unit, 9801122334",
  );
  assert.equal(parsed.hospitalName, "Bir Hospital");
});
