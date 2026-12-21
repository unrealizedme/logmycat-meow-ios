import Foundation
import Capacitor
import StoreKit

@objc(CatSlotStorePlugin)
public class CatSlotStorePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CatSlotStorePlugin"
    public let jsName = "CatSlotStore"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getEntitlements", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchaseSlot", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restorePurchases", returnType: CAPPluginReturnPromise)
    ]

    private let allowedProductIds: Set<String> = [
        "logmycat_extra_cat_slot_2",
        "logmycat_extra_cat_slot_3",
        "logmycat_extra_cat_slot_4",
        "logmycat_extra_cat_slot_5",
        "logmycat_extra_cat_slot_6",
        "logmycat_extra_cat_slot_7",
        "logmycat_extra_cat_slot_8"
    ]

    private var updatesTask: Task<Void, Never>?

    override public func load() {
        updatesTask = Task.detached(priority: .background) {
            for await result in Transaction.updates {
                if case .verified(let transaction) = result {
                    await transaction.finish()
                }
            }
        }
    }

    deinit {
        updatesTask?.cancel()
    }

    private func collectEntitledProductIds() async -> [String] {
        var entitled: Set<String> = []
        for await result in Transaction.currentEntitlements {
            if case .verified(let transaction) = result {
                if transaction.revocationDate == nil && allowedProductIds.contains(transaction.productID) {
                    entitled.insert(transaction.productID)
                }
            }
        }
        return Array(entitled).sorted()
    }

    @objc public func getEntitlements(_ call: CAPPluginCall) {
        Task {
            let productIds = await self.collectEntitledProductIds()
            call.resolve([
                "productIds": productIds,
                "unlockedPaidSlots": productIds.count
            ])
        }
    }

    @objc public func purchaseSlot(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId"), allowedProductIds.contains(productId) else {
            call.reject("Invalid productId")
            return
        }

        Task {
            do {
                let products = try await Product.products(for: [productId])
                guard let product = products.first else {
                    call.reject("Product not found in App Store Connect: \(productId)")
                    return
                }

                let result = try await product.purchase()
                switch result {
                case .success(let verification):
                    switch verification {
                    case .verified(let transaction):
                        await transaction.finish()
                        let productIds = await self.collectEntitledProductIds()
                        call.resolve([
                            "purchased": true,
                            "productId": productId,
                            "productIds": productIds,
                            "unlockedPaidSlots": max(productIds.count, 1)
                        ])
                    case .unverified(_, let error):
                        call.reject("Transaction verification failed: \(error.localizedDescription)")
                    }
                case .userCancelled:
                    call.resolve([
                        "purchased": false,
                        "cancelled": true
                    ])
                case .pending:
                    call.resolve([
                        "purchased": false,
                        "pending": true
                    ])
                @unknown default:
                    call.resolve([
                        "purchased": false
                    ])
                }
            } catch {
                call.reject("Purchase failed: \(error.localizedDescription)")
            }
        }
    }

    @objc public func restorePurchases(_ call: CAPPluginCall) {
        Task {
            do {
                try await AppStore.sync()
                let productIds = await self.collectEntitledProductIds()
                call.resolve([
                    "restored": true,
                    "productIds": productIds,
                    "unlockedPaidSlots": productIds.count
                ])
            } catch {
                call.reject("Restore failed: \(error.localizedDescription)")
            }
        }
    }
}
