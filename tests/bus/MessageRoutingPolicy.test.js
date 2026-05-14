import {describe, expect, it} from "vitest";
import {
    isFanOutMessage,
    isOwnerRoutedMessage,
    MESSAGE_ROUTING_POLICIES,
    resolveMessageRoutingPolicy
} from "../../src/bus/MessageRoutingPolicy.js";

describe("MessageRoutingPolicy", () => {

    it("classifies command and request families as owner-routed messages", () => {
        expect(resolveMessageRoutingPolicy({family: "command"})).toBe(MESSAGE_ROUTING_POLICIES.OWNER);
        expect(resolveMessageRoutingPolicy({family: "request"})).toBe(MESSAGE_ROUTING_POLICIES.OWNER);
        expect(isOwnerRoutedMessage({family: "command"})).toBe(true);
        expect(isFanOutMessage({family: "command"})).toBe(false);
    });

    it("classifies event and fact families as fan-out messages", () => {
        expect(resolveMessageRoutingPolicy({family: "event"})).toBe(MESSAGE_ROUTING_POLICIES.FAN_OUT);
        expect(resolveMessageRoutingPolicy({family: "fact"})).toBe(MESSAGE_ROUTING_POLICIES.FAN_OUT);
        expect(isFanOutMessage({family: "event"})).toBe(true);
        expect(isOwnerRoutedMessage({family: "event"})).toBe(false);
    });

    it("allows explicit routing to override the family default", () => {
        expect(resolveMessageRoutingPolicy({
            family: "command",
            routing: "fan-out"
        })).toBe(MESSAGE_ROUTING_POLICIES.FAN_OUT);
        expect(resolveMessageRoutingPolicy({
            family: "fact",
            routing: "owner"
        })).toBe(MESSAGE_ROUTING_POLICIES.OWNER);
    });

    it("leaves platform-specific families unrestricted by default", () => {
        expect(resolveMessageRoutingPolicy({family: "runtime"})).toBe(null);
        expect(resolveMessageRoutingPolicy({family: "platform-ui"})).toBe(null);
        expect(resolveMessageRoutingPolicy({})).toBe(null);
    });

});
