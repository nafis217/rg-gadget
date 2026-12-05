namespace RgGadget.Domain;

public static class RoleNames
{
    public const string SuperAdmin = "SuperAdmin";
    public const string Manager = "Manager";
    public const string Inventory = "Inventory";
    public const string OrderStaff = "OrderStaff";
    public const string Support = "Support";
    public const string Marketing = "Marketing";
    public const string Customer = "Customer";

    public static readonly string[] AllAdminRoles =
    [
        SuperAdmin, Manager, Inventory, OrderStaff, Support, Marketing
    ];
}

