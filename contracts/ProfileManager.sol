// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title ProfileManager
 * @notice Stores on-chain display names and avatar URLs for wallet addresses.
 *         Acts as fallback identity when no Web3 domain (ENS / UD) is detected.
 */
contract ProfileManager {
    struct Profile {
        string displayName; // e.g. "Mashiro"
        string avatarUrl;   // e.g. Filebase / IPFS URL
    }

    /// @notice address => Profile
    mapping(address => Profile) private _profiles;

    event ProfileUpdated(
        address indexed user,
        string displayName,
        string avatarUrl
    );

    /**
     * @notice Update caller's own profile.
     * @param displayName Display name (max 64 chars). Pass "" to clear.
     * @param avatarUrl   URL string (max 512 chars). Pass "" to clear.
     */
    function updateProfile(
        string calldata displayName,
        string calldata avatarUrl
    ) external {
        require(bytes(displayName).length <= 64, "Name too long");
        require(bytes(avatarUrl).length <= 512, "URL too long");

        Profile storage p = _profiles[msg.sender];
        p.displayName = displayName;
        p.avatarUrl = avatarUrl;

        emit ProfileUpdated(msg.sender, p.displayName, p.avatarUrl);
    }

    /**
     * @notice Clear caller's profile.
     */
    function clearProfile() external {
        delete _profiles[msg.sender];
        emit ProfileUpdated(msg.sender, "", "");
    }

    /**
     * @notice Read a profile for any address.
     */
    function getProfile(address user)
        external
        view
        returns (string memory displayName, string memory avatarUrl)
    {
        Profile storage p = _profiles[user];
        return (p.displayName, p.avatarUrl);
    }

    /**
     * @notice Batch-read profiles for multiple addresses.
     */
    function getProfiles(address[] calldata users)
        external
        view
        returns (string[] memory displayNames, string[] memory avatarUrls)
    {
        displayNames = new string[](users.length);
        avatarUrls   = new string[](users.length);
        for (uint256 i = 0; i < users.length; i++) {
            Profile storage p = _profiles[users[i]];
            displayNames[i] = p.displayName;
            avatarUrls[i]   = p.avatarUrl;
        }
    }
}
